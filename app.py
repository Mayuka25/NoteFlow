import os
import re
from datetime import datetime, timedelta
from functools import wraps

from flask import (
    Flask, render_template, request, redirect,
    url_for, session, flash, jsonify
)
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import generate_password_hash, check_password_hash
from sqlalchemy import inspect, text

app = Flask(__name__)

# ---------------- CONFIGURATION ----------------

app.config["SECRET_KEY"] = os.environ.get(
    "SECRET_KEY", "noteflow-development-secret-change-this"
)

database_url = os.environ.get("DATABASE_URL")

if database_url:
    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://", "postgresql+psycopg://", 1
        )
    elif database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://", "postgresql+psycopg://", 1
        )

app.config["SQLALCHEMY_DATABASE_URI"] = (
    database_url or "sqlite:///smartnotes.db"
)

app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["PERMANENT_SESSION_LIFETIME"] = timedelta(days=7)

db = SQLAlchemy(app)

MAX_ATTEMPTS = 3
LOCKOUT_DURATION = 5

ALLOWED_COLORS = {"purple", "blue", "pink", "green", "yellow"}


# ---------------- DATABASE MODELS ----------------

class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(100), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)

    notes = db.relationship(
        "Note",
        backref="owner",
        cascade="all, delete-orphan",
        lazy=True
    )


class LoginAttempt(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    email = db.Column(db.String(150), unique=True, nullable=False)
    attempts = db.Column(db.Integer, default=0)
    locked_until = db.Column(db.DateTime, nullable=True)


class Note(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("user.id"), nullable=False)
    title = db.Column(db.String(200), nullable=False)
    content = db.Column(db.Text, nullable=False)
    color = db.Column(db.String(20), default="purple")
    pinned = db.Column(db.Boolean, default=False)
    favourite = db.Column(db.Boolean, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )


# ---------------- DATABASE INITIALIZATION ----------------

with app.app_context():
    os.makedirs(app.instance_path, exist_ok=True)
    db.create_all()

    columns = [
        column["name"]
        for column in inspect(db.engine).get_columns("note")
    ]

    if "favourite" not in columns:
        with db.engine.begin() as connection:
            connection.execute(text(
                "ALTER TABLE note ADD COLUMN favourite BOOLEAN DEFAULT FALSE NOT NULL"
            ))


# ---------------- HELPERS ----------------

def login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            flash("Please login to continue.", "error")
            return redirect(url_for("login"))

        return function(*args, **kwargs)

    return wrapper


def api_login_required(function):
    @wraps(function)
    def wrapper(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "Please login again."}), 401

        return function(*args, **kwargs)

    return wrapper


def valid_email(email):
    return bool(re.match(r"^[^@\s]+@[^@\s]+\.[^@\s]+$", email))


def get_login_attempt(email):
    attempt = LoginAttempt.query.filter_by(email=email).first()

    if not attempt:
        attempt = LoginAttempt(email=email, attempts=0)
        db.session.add(attempt)
        db.session.commit()

    return attempt


def remaining_lock_time(attempt):
    if not attempt or not attempt.locked_until:
        return 0

    remaining = (
        attempt.locked_until - datetime.utcnow()
    ).total_seconds()

    return max(0, int(remaining))


def login_page(remaining=0):
    return render_template(
        "login.html",
        lock_remaining_seconds=remaining
    )


def note_to_dict(note):
    return {
        "id": note.id,
        "title": note.title,
        "content": note.content,
        "color": note.color,
        "pinned": bool(note.pinned),
        "favourite": bool(note.favourite),
        "created_at": note.created_at.isoformat() if note.created_at else None,
        "updated_at": note.updated_at.isoformat() if note.updated_at else None
    }


def get_owned_note(note_id):
    return Note.query.filter_by(
        id=note_id,
        user_id=session["user_id"]
    ).first()


# ---------------- HOME ----------------

@app.route("/")
def home():
    if "user_id" in session:
        return redirect(url_for("dashboard"))

    return redirect(url_for("login"))


# ---------------- SIGNUP ----------------

@app.route("/signup", methods=["GET", "POST"])
def signup():

    if "user_id" in session:
        return redirect(url_for("dashboard"))

    if request.method == "POST":
        name = request.form.get("name", "").strip()
        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")
        confirm_password = request.form.get("confirm_password", "")

        if not all([name, email, password, confirm_password]):
            flash("Please fill in all fields.", "error")
            return redirect(url_for("signup"))

        if not valid_email(email):
            flash("Please enter a valid email address.", "error")
            return redirect(url_for("signup"))

        if len(password) < 8:
            flash("Password must contain at least 8 characters.", "error")
            return redirect(url_for("signup"))

        if password != confirm_password:
            flash("Passwords do not match.", "error")
            return redirect(url_for("signup"))

        if User.query.filter_by(email=email).first():
            flash("An account with this email already exists.", "error")
            return redirect(url_for("signup"))

        user = User(
            name=name,
            email=email,
            password=generate_password_hash(password)
        )

        db.session.add(user)
        db.session.commit()

        flash("Account created successfully! Please login.", "success")
        return redirect(url_for("login"))

    return render_template("signup.html")


# ---------------- LOGIN ----------------

@app.route("/login", methods=["GET", "POST"])
def login():

    if "user_id" in session:
        return redirect(url_for("dashboard"))

    locked_email = session.get("locked_email")

    if request.method == "GET" and locked_email:
        attempt = LoginAttempt.query.filter_by(email=locked_email).first()
        remaining = remaining_lock_time(attempt)

        if remaining > 0:
            return login_page(remaining)

        session.pop("locked_email", None)

    if request.method == "POST":

        email = request.form.get("email", "").strip().lower()
        password = request.form.get("password", "")

        if not email or not password:
            flash("Please enter your email and password.", "error")
            return redirect(url_for("login"))

        attempt = get_login_attempt(email)
        remaining = remaining_lock_time(attempt)

        if remaining > 0:
            session["locked_email"] = email
            return login_page(remaining)

        if attempt.locked_until:
            attempt.attempts = 0
            attempt.locked_until = None
            db.session.commit()

        user = User.query.filter_by(email=email).first()

        if not user or not check_password_hash(user.password, password):

            attempt.attempts += 1

            if attempt.attempts >= MAX_ATTEMPTS:
                attempt.attempts = 0
                attempt.locked_until = (
                    datetime.utcnow() +
                    timedelta(minutes=LOCKOUT_DURATION)
                )

                db.session.commit()
                session["locked_email"] = email

                return login_page(LOCKOUT_DURATION * 60)

            remaining_attempts = MAX_ATTEMPTS - attempt.attempts
            db.session.commit()

            flash(
                f"Incorrect email or password. {remaining_attempts} attempt(s) remaining.",
                "error"
            )

            return redirect(url_for("login"))

        attempt.attempts = 0
        attempt.locked_until = None
        db.session.commit()

        session.clear()
        session.permanent = True
        session["user_id"] = user.id
        session["user_name"] = user.name

        flash("Login successful!", "success")
        return redirect(url_for("dashboard"))

    return login_page()


# ---------------- DASHBOARD ----------------

@app.route("/dashboard")
@login_required
def dashboard():
    return render_template(
        "dashboard.html",
        name=session.get("user_name")
    )


# ---------------- NOTES API ----------------

@app.route("/api/notes", methods=["GET", "POST"])
@api_login_required
def notes():

    if request.method == "GET":
        user_notes = Note.query.filter_by(
            user_id=session["user_id"]
        ).order_by(
            Note.pinned.desc(),
            Note.updated_at.desc()
        ).all()

        return jsonify({
            "notes": [note_to_dict(note) for note in user_notes]
        })

    data = request.get_json(silent=True) or {}

    title = str(data.get("title", "")).strip()
    content = str(data.get("content", "")).strip()
    color = data.get("color", "purple")

    if not title or not content:
        return jsonify({"error": "Title and content are required."}), 400

    if len(title) > 200:
        return jsonify({"error": "Title cannot exceed 200 characters."}), 400

    if color not in ALLOWED_COLORS:
        color = "purple"

    note = Note(
        user_id=session["user_id"],
        title=title,
        content=content,
        color=color
    )

    db.session.add(note)
    db.session.commit()

    return jsonify({
        "message": "Note created successfully.",
        "note": note_to_dict(note)
    }), 201


@app.route("/api/notes/<int:note_id>", methods=["PUT", "DELETE"])
@api_login_required
def manage_note(note_id):

    note = get_owned_note(note_id)

    if not note:
        return jsonify({"error": "Note not found."}), 404

    if request.method == "DELETE":
        db.session.delete(note)
        db.session.commit()

        return jsonify({"message": "Note deleted successfully."})

    data = request.get_json(silent=True) or {}

    if "title" in data:
        title = str(data["title"]).strip()

        if not title or len(title) > 200:
            return jsonify({
                "error": "Enter a valid title (maximum 200 characters)."
            }), 400

        note.title = title

    if "content" in data:
        content = str(data["content"]).strip()

        if not content:
            return jsonify({"error": "Content cannot be empty."}), 400

        note.content = content

    if "color" in data and data["color"] in ALLOWED_COLORS:
        note.color = data["color"]

    if "pinned" in data:
        note.pinned = bool(data["pinned"])

    if "favourite" in data:
        note.favourite = bool(data["favourite"])

    note.updated_at = datetime.utcnow()
    db.session.commit()

    return jsonify({
        "message": "Note updated successfully.",
        "note": note_to_dict(note)
    })


# ---------------- LOGOUT ----------------

@app.route("/logout")
def logout():
    session.clear()
    flash("You have been logged out successfully.", "success")

    return redirect(url_for("login"))


# ---------------- ERROR HANDLERS ----------------

@app.errorhandler(404)
def page_not_found(error):
    return "Page not found.", 404


@app.errorhandler(500)
def internal_server_error(error):
    db.session.rollback()
    return "Something went wrong. Please try again.", 500


# ---------------- RUN APPLICATION ----------------

if __name__ == "__main__":
    app.run(debug=True)