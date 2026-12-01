# 📝 NoteFlow – Smart Notes Management System

A modern, full-stack notes management application built using Python Flask. NoteFlow helps users securely create, organize, edit, search, pin, favourite, and manage their personal notes through an intuitive dashboard.

## 🌐 Live Demo

🚀 **Try NoteFlow here:**  
https://noteflow-62jk.onrender.com

Experience the application live without installing anything locally!

---

## ✨ Features

### 🔐 User Authentication
- User registration and login.
- Secure password hashing.
- Session-based authentication.
- Account lockout for 5 minutes after 3 consecutive failed login attempts.
- Individual user data protection.

### 📒 Note Management
- Create new notes.
- Edit existing notes.
- Delete unwanted notes.
- Auto-save functionality.
- Pin important notes.
- Mark notes as favourites.
- Persistent note storage using SQLite.

### 🔍 Organization
- Search notes instantly.
- Filter and organize notes.
- User-specific dashboard.
- Multiple note colour options.
- Responsive user interface.

### 🎨 User Interface
- Modern dark-themed interface.
- Clean and intuitive dashboard.
- Interactive elements and animations.
- Responsive design for different screen sizes.
- Smooth user experience.

---

## 🛠️ Tech Stack

**Frontend**
- HTML5
- CSS3
- JavaScript
- Jinja2 Templates

**Backend**
- Python
- Flask

**Database**
- SQLite
- Flask-SQLAlchemy

**Deployment**
- Render

---

## 📂 Project Structure

```text
NoteFlow/
│
├── app.py
├── requirements.txt
│
├── templates/
│   ├── base.html
│   ├── dashboard.html
│   ├── login.html
│   └── signup.html
│
├── static/
│   ├── css/
│   │   └── style.css
│   └── js/
│       └── script.js
│
└── README.md
```

---

## ⚙️ Installation and Setup

Follow these steps to run NoteFlow locally.

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project Directory

```bash
cd NoteFlow
```

### 3. Install Dependencies

```bash
pip install -r requirements.txt
```

### 4. Run the Application

```bash
python app.py
```

### 5. Open in Browser

```text
http://127.0.0.1:5000
```

Register an account and start managing your notes!

---

## 🔒 Security

- Passwords are stored using secure password hashing.
- Authentication is managed through Flask sessions.
- Login attempts are restricted to prevent repeated failed attempts.
- Notes are associated with individual user accounts.

---

## 🎯 Project Objective

The objective of NoteFlow is to develop a practical full-stack web application that demonstrates backend development, database integration, user authentication, CRUD operations, and frontend-backend communication using Flask.

---

## 🚀 Deployment

NoteFlow is deployed using Render.

**Live Application:**  
https://noteflow-62jk.onrender.com

---

## 👩‍💻 Developed By

**Mayuka M**

Electronics and Communication Engineering Student

GitHub: https://github.com/Mayuka25

---

⭐ If you find this project useful, consider giving it a star!
