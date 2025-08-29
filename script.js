// ---------- Helpers & Storage ----------
const LS_KEYS = {
  USERS: 'expenza_users_v1',
  CURRENT: 'expenza_current_user_v1'
};

function readUsers(){
  const raw = localStorage.getItem(LS_KEYS.USERS);
  return raw ? JSON.parse(raw) : {};
}
function writeUsers(users){
  localStorage.setItem(LS_KEYS.USERS, JSON.stringify(users));
}
function getCurrentEmail(){
  return localStorage.getItem(LS_KEYS.CURRENT);
}
function setCurrentEmail(email){
  if(email) localStorage.setItem(LS_KEYS.CURRENT, email);
  else localStorage.removeItem(LS_KEYS.CURRENT);
}
function getUser(){
  const email = getCurrentEmail();
  if(!email) return null;
  const u = readUsers()[email];
  return u ? { email, ...u } : null;
}
function updateUser(updatedUser){
  const users = readUsers();
  users[updatedUser.email] = {
    name: updatedUser.name,
    password: updatedUser.password,
    expenses: updatedUser.expenses || []
  };
  writeUsers(users);
}
function fmtINR(n){
  n = Number(n||0);
  return '₹' + n.toLocaleString('en-IN');
}
function monthKey(dateStr){
  const d = dateStr ? new Date(dateStr) : new Date();
  return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0');
}
function toast(msg){
  const t = document.getElementById('toast');
  if(!t) return alert(msg);
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(()=>t.classList.remove('show'), 1800);
}

// ---------- Navbar / Layout ----------
function setupNavbar(){
  const btn = document.getElementById('hamburger');
  const links = document.getElementById('navbarLinks');
  if(btn && links){
    btn.addEventListener('click', ()=>links.classList.toggle('open'));
  }

  const email = getCurrentEmail();
  const authEls = document.querySelectorAll('[data-auth]');
  authEls.forEach(el=>{
    const state = el.getAttribute('data-auth');
    el.style.display = (state === 'logged-in')
      ? (email ? '' : 'none')
      : (email ? 'none' : '');
  });

  const logoutBtn = document.getElementById('logoutBtn');
  if(logoutBtn){
    logoutBtn.addEventListener('click', ()=>{
      setCurrentEmail(null);
      toast('Logged out');
      setTimeout(()=>{ window.location.href = 'index.html'; }, 500);
    });
  }

  const yearEl = document.getElementById('year');
  if(yearEl) yearEl.textContent = new Date().getFullYear();
}
document.addEventListener('DOMContentLoaded', setupNavbar);

// ---------- Signup ----------
function setupSignup(){
  const form = document.getElementById('signupForm');
  if(!form) return;

  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const name = document.getElementById('signupName').value.trim();
    const email = document.getElementById('signupEmail').value.trim().toLowerCase();
    const password = document.getElementById('signupPassword').value;

    const users = readUsers();
    if(users[email]){ toast('Email already registered'); return; }

    users[email] = { name, password, expenses: [] };
    writeUsers(users);
    setCurrentEmail(email);
    toast('Account created!');
    setTimeout(()=>{ window.location.href = 'profile.html'; }, 600);
  });
}
document.addEventListener('DOMContentLoaded', setupSignup);

// ---------- Login ----------
function setupLogin(){
  const form = document.getElementById('loginForm');
  if(!form) return;

  form.addEventListener('submit', (e)=>{
    e.preventDefault();
    const email = document.getElementById('loginEmail').value.trim().toLowerCase();
    const password = document.getElementById('loginPassword').value;

    const users = readUsers();
    const u = users[email];
    if(!u || u.password !== password){
      toast('Invalid email or password');
      return;
    }
    setCurrentEmail(email);
    toast('Welcome back!');
    setTimeout(()=>{ window.location.href = 'profile.html'; }, 500);
  });
}
document.addEventListener('DOMContentLoaded', setupLogin);

// ---------- Dashboard / Profile ----------
function calcStats(expenses, month=null){
  let filtered = expenses;
  if(month){
    filtered = expenses.filter(e=> monthKey(e.date) === month);
  }
  const total = filtered.reduce((sum,e)=> sum + Number(e.amount||0), 0);
  const byCat = {};
  filtered.forEach(e=>{
    byCat[e.category] = (byCat[e.category]||0) + Number(e.amount||0);
  });
  let topCat = '—', topVal = 0;
  Object.entries(byCat).forEach(([k,v])=>{
    if(v>topVal){ topVal=v; topCat=k; }
  });
  return { total, count: filtered.length, topCat };
}

function renderDashboard(){
  const onProfile = !!document.getElementById('userName');
  if(!onProfile) return;

  const user = getUser();
  if(!user){
    toast('Please log in');
    setTimeout(()=>{ window.location.href = 'login.html'; }, 600);
    return;
  }

  // Welcome
  document.getElementById('userName').textContent = user.name;
  document.getElementById('userEmail').textContent = user.email;

  // Date default
  const dateInput = document.getElementById('exDate');
  if(dateInput && !dateInput.value){
    const d = new Date();
    dateInput.value = d.toISOString().slice(0,10);
  }

  // Stats
  const mKey = monthKey(new Date());
  const stats = calcStats(user.expenses, mKey);
  document.getElementById('dashSpent').textContent = fmtINR(stats.total);
  document.getElementById('dashEntries').textContent = stats.count;
  document.getElementById('dashTopCat').textContent = stats.topCat;

  // Table
  const tbody = document.getElementById('expensesTbody');
  function drawTable(list){
    tbody.innerHTML = '';
    if(list.length === 0){
      const tr = document.createElement('tr');
      const td = document.createElement('td');
      td.colSpan = 5;
      td.className = 'muted';
      td.textContent = 'No expenses yet.';
      tr.appendChild(td);
      tbody.appendChild(tr);
      return;
    }
    list.forEach(e=>{
      const tr = document.createElement('tr');
      tr.innerHTML = `
        <td>${e.title}</td>
        <td>${e.category}</td>
        <td>${e.date}</td>
        <td class="right">${fmtINR(e.amount)}</td>
        <td class="right">
          <div class="row-actions">
            <button class="delete" data-id="${e.id}">Delete</button>
          </div>
        </td>
      `;
      tbody.appendChild(tr);
    });
  }
  drawTable(user.expenses.slice().reverse());

  // Filters
  const searchInput = document.getElementById('searchInput');
  const filterCat = document.getElementById('filterCategory');
  const filterMonth = document.getElementById('filterMonth');
  function applyFilters(){
    let list = user.expenses.slice().reverse();
    const q = (searchInput.value||'').toLowerCase();
    const cat = filterCat.value;
    const m = filterMonth.value;
    if(q){
      list = list.filter(e=> (e.title||'').toLowerCase().includes(q) || (e.note||'').toLowerCase().includes(q));
    }
    if(cat){
      list = list.filter(e=> e.category === cat);
    }
    if(m){
      list = list.filter(e=> monthKey(e.date) === m);
    }
    drawTable(list);
  }
  [searchInput, filterCat, filterMonth].forEach(el=> el && el.addEventListener('input', applyFilters));

  // Add expense
  const exForm = document.getElementById('expenseForm');
  exForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const title = document.getElementById('exTitle').value.trim();
    const amount = Number(document.getElementById('exAmount').value);
    const category = document.getElementById('exCategory').value;
    const date = document.getElementById('exDate').value || new Date().toISOString().slice(0,10);
    const note = document.getElementById('exNote').value.trim();

    if(!title || !amount){ toast('Please enter title and amount'); return; }

    const users = readUsers();
    const u = users[user.email];
    const ex = { id: Date.now(), title, amount, category, date, note };
    u.expenses.push(ex);
    writeUsers(users);
    toast('Expense added');

    exForm.reset();
    document.getElementById('exDate').value = date;
    user.expenses = u.expenses;
    applyFilters();
    const stats2 = calcStats(user.expenses, mKey);
    document.getElementById('dashSpent').textContent = fmtINR(stats2.total);
    document.getElementById('dashEntries').textContent = stats2.count;
    document.getElementById('dashTopCat').textContent = stats2.topCat;
  });

  // Delete expense
  tbody.addEventListener('click', (e)=>{
    const btn = e.target.closest('button.delete');
    if(!btn) return;
    const id = Number(btn.getAttribute('data-id'));
    const users = readUsers();
    const u = users[user.email];
    u.expenses = u.expenses.filter(x=> x.id !== id);
    writeUsers(users);
    user.expenses = u.expenses;
    toast('Deleted');
    applyFilters();
    const stats2 = calcStats(user.expenses, mKey);
    document.getElementById('dashSpent').textContent = fmtINR(stats2.total);
    document.getElementById('dashEntries').textContent = stats2.count;
    document.getElementById('dashTopCat').textContent = stats2.topCat;
  });

  // Export JSON
  const exportBtn = document.getElementById('exportJsonBtn');
  exportBtn?.addEventListener('click', ()=>{
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(user, null, 2));
    const a = document.createElement('a');
    a.href = dataStr;
    a.download = `expenza-${user.email.replace(/[^a-z0-9]/gi,'_')}.json`;
    a.click();
  });

  // Clear data
  const clearBtn = document.getElementById('clearAllBtn');
  clearBtn?.addEventListener('click', ()=>{
    if(!confirm('This will delete ALL your expenses. Continue?')) return;
    const users = readUsers();
    users[user.email].expenses = [];
    writeUsers(users);
    user.expenses = [];
    toast('Cleared your data');
    applyFilters();
    document.getElementById('dashSpent').textContent = fmtINR(0);
    document.getElementById('dashEntries').textContent = 0;
    document.getElementById('dashTopCat').textContent = '—';
  });

  // 🔹 Update Email
  document.getElementById("updateEmailBtn")?.addEventListener("click", () => {
    const newEmail = document.getElementById("newEmail").value.trim().toLowerCase();
    if(!newEmail){ alert("⚠️ Enter a valid email!"); return; }

    const users = readUsers();
    if(users[newEmail]){ alert("❌ This email already exists!"); return; }

    // Move data to new email
    delete users[user.email];
    users[newEmail] = { name: user.name, password: user.password, expenses: user.expenses };
    writeUsers(users);
    setCurrentEmail(newEmail);

    document.getElementById("userEmail").textContent = newEmail;
    alert("✅ Email updated!");
    document.getElementById("newEmail").value = "";
  });

  // 🔹 Change Password
  document.getElementById("changePasswordBtn")?.addEventListener("click", () => {
    const currentPass = document.getElementById("currentPassword").value;
    const newPass = document.getElementById("newPassword").value;
    const confirmPass = document.getElementById("confirmPassword").value;

    if(!currentPass || !newPass || !confirmPass){
      alert("⚠️ Please fill all fields!");
      return;
    }
    if(currentPass !== user.password){
      alert("❌ Current password is incorrect!");
      return;
    }
    if(newPass !== confirmPass){
      alert("❌ New passwords do not match!");
      return;
    }
    if(newPass.length < 6){
      alert("⚠️ Password must be at least 6 characters.");
      return;
    }

    const users = readUsers();
    users[user.email].password = newPass;
    writeUsers(users);

    alert("✅ Password updated!");
    document.getElementById("currentPassword").value = "";
    document.getElementById("newPassword").value = "";
    document.getElementById("confirmPassword").value = "";
  });
}
document.addEventListener('DOMContentLoaded', renderDashboard);

// ---------- Home stats ----------
function renderHome(){
  const monthEl = document.getElementById('homeMonthName');
  if(!monthEl) return;
  const email = getCurrentEmail();
  const users = readUsers();
  const u = email ? users[email] : null;
  const mKey = monthKey(new Date());
  monthEl.textContent = new Date().toLocaleString('en-GB', { month:'long', year:'numeric' });
  if(!u){
    document.getElementById('homeSpent').textContent = '—';
    document.getElementById('homeEntries').textContent = '—';
    document.getElementById('homeTopCat').textContent = '—';
    return;
  }
  const s = calcStats(u.expenses, mKey);
  document.getElementById('homeSpent').textContent = fmtINR(s.total);
  document.getElementById('homeEntries').textContent = s.count;
  document.getElementById('homeTopCat').textContent = s.topCat;
}
document.addEventListener('DOMContentLoaded', renderHome);
