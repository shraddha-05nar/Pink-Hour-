import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const storageKey = 'pink-hour-v1';
const ownerKey = 'pink-hour-owner';
const pendingKey = 'pink-hour-pending';
const versionKey = 'pink-hour-cloud-version';

export function setupCloud() {
  const panel = document.getElementById('cloud-panel');
  if (!url || !key) {
    panel.innerHTML = '<div class="cloud-control"><small>Local mode · Database not configured</small></div>';
    return;
  }
  const client = createClient(url, key);
  let user = null, version = 0, dirty = false, busy = false, blocked = false, timer, generation = 0;
  panel.innerHTML = '<div class="cloud-control"><button id="cloud-open">☁ Cloud account</button><small id="cloud-status">Connecting…</small></div><dialog id="cloud-dialog"><form id="cloud-form"><h2>Cloud account</h2><label>Email</label><input id="cloud-email" type="email" required autocomplete="email"><label>Password</label><input id="cloud-password" type="password" minlength="8" required autocomplete="current-password"><div class="row" style="margin-top:16px"><button class="primary" type="submit">Sign in</button><button type="button" id="cloud-register">Create account</button><button type="button" id="cloud-close">Close</button></div></form><div id="cloud-signed" hidden><h2>Cloud synchronization</h2><p id="cloud-account"></p><div class="row" style="margin-top:16px"><button id="cloud-push">Save now</button><button id="cloud-pull">Load cloud copy</button><button id="cloud-logout">Sign out</button><button id="cloud-close2">Close</button></div></div><p id="cloud-message" class="muted" style="margin-top:12px"></p></dialog>';
  const el = id => document.getElementById(id);
  const status = s => { el('cloud-status').textContent = s; el('cloud-message').textContent = s; };
  const backup = () => {
    const blob = new Blob([JSON.stringify(window.pinkApp.snapshot(), null, 2)], {type:'application/json'});
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'pink-hour-conflict-backup.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href),1000);
  };
  function mark() {
    if (!user || blocked) return;
    dirty = true; generation++;
    localStorage.setItem(pendingKey, 'true');
    status('Unsaved changes · syncing soon');
    clearTimeout(timer); timer = setTimeout(push, 900);
  }
  window.pinkCloud = { changed: mark };
  async function push() {
    if (!user || busy || blocked || !dirty) return;
    busy = true; const g = generation; const currentUser = user.id;
    try {
      const snapshot = window.pinkApp.snapshot();
      const {data, error} = await client.rpc('pink_save_workspace', {p_state: snapshot, p_expected_version: version});
      if (error) throw error;
      if (user?.id !== currentUser) return;
      if (data === null) { blocked = true; status('Cloud conflict. Export a backup, then load the latest cloud copy.'); return; }
      version = Number(data); localStorage.setItem(versionKey, String(version));
      if (g === generation) { dirty = false; localStorage.removeItem(pendingKey); status('Cloud saved'); }
    } catch (e) { status('Cloud save failed: ' + e.message); }
    finally { busy = false; if (dirty && !blocked && g !== generation) { clearTimeout(timer); timer = setTimeout(push, 900); } }
  }
  async function readCloud() {
    const { data, error } = await client.from('pink_workspaces').select('state,version').eq('user_id', user.id).maybeSingle();
    if (error) throw error;
    return data;
  }
  async function connect(account) {
    user = account;
    el('cloud-form').hidden = !!user;
    el('cloud-signed').hidden = !user;
    if (!user) { status('Local mode · Sign in to sync'); return; }
    el('cloud-account').textContent = user.email || 'Signed in';
    blocked = true;
    try {
      const owner = localStorage.getItem(ownerKey);
      const pending = localStorage.getItem(pendingKey) === 'true';
      const cachedVersion = Number(localStorage.getItem(versionKey) || 0);
      if (owner && owner !== user.id) { window.pinkApp.restoreDefault(); localStorage.removeItem(pendingKey); localStorage.removeItem(versionKey); }
      const row = await readCloud();
      localStorage.setItem(ownerKey, user.id);
      if (row) {
        version = Number(row.version);
        if (pending && owner === user.id) {
          if (cachedVersion !== version) { status('Cloud conflict. Use Load cloud copy to resolve.'); return; }
          dirty = true; blocked = false; await push(); return;
        }
        if (!owner && window.pinkApp.snapshot().sessions.length + window.pinkApp.snapshot().tasks.length + window.pinkApp.snapshot().events.length > 0) backup();
        window.pinkApp.replace(row.state);
        localStorage.setItem(versionKey, String(version)); localStorage.removeItem(pendingKey);
        status('Cloud loaded');
      } else {
        version = 0; localStorage.setItem(versionKey, '0'); dirty = true;
      }
      blocked = false; if (dirty) await push();
    } catch(e) { status('Cloud connection failed: ' + e.message); }
  }
  el('cloud-open').onclick = () => el('cloud-dialog').showModal();
  el('cloud-close').onclick = el('cloud-close2').onclick = () => el('cloud-dialog').close();
  el('cloud-form').onsubmit = async ev => { ev.preventDefault(); const {data,error} = await client.auth.signInWithPassword({email:el('cloud-email').value,password:el('cloud-password').value}); if(error)status(error.message); else await connect(data.user); };
  el('cloud-register').onclick = async () => { if(!el('cloud-form').reportValidity())return; const {data,error} = await client.auth.signUp({email:el('cloud-email').value,password:el('cloud-password').value}); if(error)status(error.message); else if(data.session)await connect(data.user); else status('Check your email to confirm your account, then sign in.'); };
  el('cloud-push').onclick = async () => { if(blocked)return status('Resolve the conflict by loading the cloud copy first.'); dirty=true; await push(); };
  el('cloud-pull').onclick = async () => { if(busy)return; if(!confirm('Replace local data with the latest cloud copy? A JSON backup will be downloaded first.'))return; try { const row=await readCloud(); if(!row)return status('No cloud copy yet.'); backup(); blocked=true; window.pinkApp.replace(row.state); version=Number(row.version); localStorage.setItem(versionKey,String(version)); localStorage.removeItem(pendingKey); dirty=false;blocked=false;status('Cloud loaded'); }catch(e){status(e.message);} };
  el('cloud-logout').onclick = async () => { if(busy)return status('Wait until sync finishes.'); if(dirty&&!blocked)await push(); if(dirty||blocked){if(!confirm('Local changes may not be synced. Download a backup and sign out?'))return;backup();} const {error}=await client.auth.signOut(); if(error)return status(error.message); clearTimeout(timer); user=null; dirty=false; blocked=false; window.pinkApp.restoreDefault(); [ownerKey,pendingKey,versionKey].forEach(k=>localStorage.removeItem(k)); await connect(null); el('cloud-dialog').close(); };
  
// Forgot Password
const forgotButton = document.createElement('button');
forgotButton.type = 'button';
forgotButton.textContent = 'Forgot password?';
forgotButton.style.marginTop = '12px';

el('cloud-form').appendChild(forgotButton);

forgotButton.onclick = async () => {
    const emailInput = el('cloud-email');

    if (!emailInput.value || !emailInput.reportValidity()) {
        status('Please enter your registered email address.');
        return;
    }

    forgotButton.disabled = true;

    try {
        const { error } = await client.auth.resetPasswordForEmail(
            emailInput.value.trim(),
            {
                redirectTo: window.location.origin
            }
        );

        if (error) {
            status(error.message);
        } else {
            status('If the account exists, a reset link has been sent.');
        }
    } finally {
        forgotButton.disabled = false;
    }
};

// New password dialog
const recoveryDialog = document.createElement('dialog');

recoveryDialog.innerHTML = `
    <form id="recovery-form">
        <h2>Reset your password 🌸</h2>
        <p>Choose a new password for your PINK HOUR account.</p>

        <label>New password</label>
        <input id="new-password" type="password"
               minlength="8" required autocomplete="new-password">

        <label>Confirm password</label>
        <input id="confirm-password" type="password"
               minlength="8" required autocomplete="new-password">

        <button class="primary" type="submit"
                style="margin-top:16px">
            Update password
        </button>

        <p id="recovery-message"></p>
    </form>
`;

document.body.appendChild(recoveryDialog);

// Detect password recovery link
client.auth.onAuthStateChange((event, session) => {
    if (event === 'PASSWORD_RECOVERY' && session) {
        setTimeout(() => {
            if (el('cloud-dialog').open) {
                el('cloud-dialog').close();
            }

            if (!recoveryDialog.open) {
                recoveryDialog.showModal();
            }
        }, 0);
    }
});

// Save the new password
el('recovery-form').onsubmit = async (event) => {
    event.preventDefault();

    const password = el('new-password').value;
    const confirmPassword = el('confirm-password').value;
    const message = el('recovery-message');

    if (password !== confirmPassword) {
        message.textContent = 'Passwords do not match.';
        return;
    }

    const { error } = await client.auth.updateUser({
        password: password
    });

    if (error) {
        message.textContent = error.message;
        return;
    }

    el('recovery-form').reset();
    recoveryDialog.close();
    alert('Password updated successfully! 🌸');
};

  client.auth.getSession().then(({data,error}) => error ? status(error.message) : connect(data.session?.user || null));
  window.addEventListener('online', () => { if(dirty&&!blocked)push(); });
}
