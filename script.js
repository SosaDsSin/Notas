// --- CONFIGURACIÓN DE FIREBASE (proyecto: proyecto-13042) ---
const firebaseConfig = {
    apiKey: "AIzaSyDTn8P-f2Guwg7w4vhIyhBiBSXAOViSzsI",
    authDomain: "proyecto-13042.firebaseapp.com",
    projectId: "proyecto-13042",
    storageBucket: "proyecto-13042.firebasestorage.app",
    messagingSenderId: "845322239757",
    appId: "1:845322239757:web:c40af7f6e93234777ffa44",
    measurementId: "G-YNSPHD52N8"
};

// Inicializar Firebase
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();

// --- ELEMENTOS DE LA UI ---
const authContainer = document.getElementById('auth-container');
const appContainer = document.getElementById('app-container');
const authForm = document.getElementById('auth-form');
const authTitle = document.getElementById('auth-title');
const authSubmit = document.getElementById('auth-submit');
const authToggle = document.getElementById('auth-toggle');
const authError = document.getElementById('auth-error');
const form = document.getElementById('todo-form');
const taskList = document.getElementById('task-list');
const taskCount = document.getElementById('task-count');
const statusMsg = document.getElementById('status');

let isLogin = true;

// --- MENSAJES DE ESTADO ---
function showStatus(message, isError = false) {
    statusMsg.textContent = message;
    statusMsg.className = isError
        ? 'status-msg status-visible status-error'
        : 'status-msg status-visible';
    if (showStatus._timer) clearTimeout(showStatus._timer);
    showStatus._timer = setTimeout(() => statusMsg.classList.remove('status-visible'), 5000);
}

function showAuthError(message) {
    authError.textContent = message;
    authError.classList.add('auth-error-visible');
}

// --- LÓGICA DE AUTENTICACIÓN ---

// Detectar si el usuario ya está logueado
auth.onAuthStateChanged((user) => {
    if (user) {
        authContainer.style.display = 'none';
        appContainer.style.display = 'block';
        appContainer.classList.remove('app-enter');
        void appContainer.offsetWidth;
        appContainer.classList.add('app-enter');
        authError.classList.remove('auth-error-visible');
        renderTasks();
    } else {
        authContainer.style.display = 'block';
        authContainer.classList.remove('flip-animate');
        void authContainer.offsetWidth;
        authContainer.classList.add('flip-animate');
        appContainer.style.display = 'none';
    }
});

// Función para cambiar entre Login y Registro
window.toggleAuth = () => {
    isLogin = !isLogin;
    authTitle.innerText = isLogin ? "Iniciar Sesión" : "Registrarse";
    authSubmit.innerText = isLogin ? "Entrar" : "Crear Cuenta";
    authToggle.innerHTML = isLogin
        ? '¿No tienes cuenta? <span onclick="toggleAuth()">Regístrate aquí</span>'
        : '¿Ya tienes cuenta? <span onclick="toggleAuth()">Inicia sesión</span>';
    authError.classList.remove('auth-error-visible');

    // Efecto flip al cambiar
    authForm.classList.remove('flip-animate');
    void authForm.offsetWidth;
    authForm.classList.add('flip-animate');
};

// Manejar el envío del formulario de Login/Registro
authForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('auth-email').value;
    const pass = document.getElementById('auth-password').value;

    authError.classList.remove('auth-error-visible');

    try {
        if (isLogin) {
            await auth.signInWithEmailAndPassword(email, pass);
        } else {
            await auth.createUserWithEmailAndPassword(email, pass);
        }
    } catch (error) {
        showAuthError(error.message);
    }
});

window.logout = () => auth.signOut();

// --- LÓGICA DE TAREAS CON FIRESTORE ---

// Fecha amigable: "jue, 23 de noviembre, 8:30"
function formatDateTime(dateStr, timeStr) {
    const fallback = `${dateStr || ''}${timeStr ? ` · ${timeStr}` : ''}`.trim();
    if (!dateStr) return fallback;
    const date = new Date(`${dateStr}T${timeStr || '00:00'}`);
    if (isNaN(date)) return fallback;
    const fmt = new Intl.DateTimeFormat('es-ES', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        hour: 'numeric',
        minute: '2-digit'
    });
    return fmt.format(date);
}

// Contador de tareas
function updateCounter() {
    const n = taskList.querySelectorAll('.task-card').length;
    taskCount.textContent = `${n} ${n === 1 ? 'tarea' : 'tareas'}`;
}

form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const user = auth.currentUser;
    const submitBtn = document.getElementById('submit-btn');
    const editId = submitBtn.dataset.editId;
    const title = document.getElementById('title').value.trim();

    if (!title) {
        showStatus('El título es obligatorio', true);
        return;
    }

    const data = {
        title,
        description: document.getElementById('description').value,
        date: document.getElementById('date').value,
        time: document.getElementById('time').value
    };

    try {
        if (editId) {
            await db.collection("tasks").doc(editId).update(data);
            showStatus('Tarea actualizada');
            delete submitBtn.dataset.editId;
            submitBtn.textContent = 'Agregar Tarea';
            submitBtn.classList.remove('edit-mode');
        } else {
            await db.collection("tasks").add({
                userId: user.uid,
                ...data,
                timestamp: Date.now()
            });
            showStatus('Tarea agregada');
        }
    } catch (error) {
        showStatus('Error al guardar la tarea: ' + error.message, true);
        return;
    }

    form.reset();
    renderTasks();
});

async function renderTasks() {
    const user = auth.currentUser;
    if (!user) return;

    const snapshot = await db.collection("tasks").where("userId", "==", user.uid).get();

    taskList.innerHTML = '';
    snapshot.forEach((docSnap) => {
        const task = docSnap.data();
        const id = docSnap.id;

        const div = document.createElement('div');
        div.className = 'task-card';
        div.innerHTML = `
            <h3>${task.title}</h3>
            <p>${task.description}</p>
            <div class="meta">${formatDateTime(task.date, task.time)}</div>
            <div class="actions">
                <button class="edit-btn">Editar</button>
                <button class="delete-btn">Borrar</button>
            </div>
        `;
        div.querySelector('.edit-btn').addEventListener('click', () => editTask(id, task));
        div.querySelector('.delete-btn').addEventListener('click', () => deleteTask(id));
        taskList.appendChild(div);
    });

    if (!taskList.querySelector('.task-card')) {
        const empty = document.createElement('p');
        empty.className = 'empty-state';
        empty.textContent = '¡Todavía no tienes tareas! Agrega tu primera tarea.';
        taskList.appendChild(empty);
    }

    updateCounter();
}

// Función para borrar
window.deleteTask = async (id) => {
    if (!confirm("¿Seguro que quieres borrar esta tarea?")) return;

    try {
        await db.collection("tasks").doc(id).delete();
        showStatus('Tarea eliminada');
    } catch (error) {
        showStatus('Error al borrar la tarea: ' + error.message, true);
        return;
    }
    renderTasks();
};

window.editTask = (id, task) => {
    document.getElementById('title').value = task.title;
    document.getElementById('description').value = task.description;
    document.getElementById('date').value = task.date;
    document.getElementById('time').value = task.time;

    const submitBtn = document.getElementById('submit-btn');
    submitBtn.textContent = 'Guardar Cambios';
    submitBtn.dataset.editId = id;
    submitBtn.classList.add('edit-mode');
    showStatus('Editando tarea: modifica los datos y pulsa Guardar Cambios.');
    document.getElementById('title').focus();
};
