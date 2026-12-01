document.addEventListener("DOMContentLoaded", () => {

    // ELEMENTS
    const notesGrid = document.getElementById("notesGrid");
    const emptyState = document.getElementById("emptyState");
    const searchInput = document.getElementById("searchNotes");

    const modal = document.getElementById("noteModal");
    const noteForm = document.getElementById("noteForm");

    const noteId = document.getElementById("noteId");
    const noteTitle = document.getElementById("noteTitle");
    const noteContent = document.getElementById("noteContent");
    const noteColor = document.getElementById("noteColor");
    const wordCount = document.getElementById("wordCount");

    const createBtn = document.getElementById("createNoteBtn");
    const emptyCreateBtn = document.getElementById("emptyCreateBtn");
    const closeBtn = document.getElementById("closeModal");
    const cancelBtn = document.getElementById("cancelNote");

    const totalNotes = document.getElementById("totalNotes");
    const pinnedNotes = document.getElementById("pinnedNotes");
    const favouriteNotes = document.getElementById("favouriteNotes");

    let notes = [];
    let activeFilter = "all";

    // DATE AND TIME
    function updateDateTime() {
        const dateElement = document.getElementById("currentDateTime");

        if (dateElement) {
            dateElement.textContent = new Date().toLocaleString("en-IN", {
                weekday: "long",
                day: "numeric",
                month: "long",
                year: "numeric",
                hour: "2-digit",
                minute: "2-digit"
            });
        }
    }

    updateDateTime();
    setInterval(updateDateTime, 60000);


    // TOAST
    function showToast(message, type = "success") {
        const toast = document.createElement("div");

        toast.className = "flash-message " + type;
        toast.textContent = message;

        toast.style.position = "fixed";
        toast.style.bottom = "25px";
        toast.style.right = "25px";
        toast.style.zIndex = "99999";
        toast.style.padding = "15px 22px";
        toast.style.borderRadius = "12px";
        toast.style.background = "#1d1a35";
        toast.style.color = "#fff";
        toast.style.border = "1px solid rgba(150,117,255,.4)";

        document.body.appendChild(toast);

        setTimeout(() => {
            toast.remove();
        }, 3000);
    }


    // API REQUEST
    async function apiRequest(url, method = "GET", data = null) {

        const options = {
            method,
            headers: {
                "Content-Type": "application/json"
            }
        };

        if (data) {
            options.body = JSON.stringify(data);
        }

        const response = await fetch(url, options);

        if (response.status === 401) {
            window.location.href = "/login";
            throw new Error("Session expired. Please login again.");
        }

        const result = await response.json();

        if (!response.ok) {
            throw new Error(result.error || "Something went wrong.");
        }

        return result;
    }


    // LOAD NOTES
    async function loadNotes() {
        try {
            const result = await apiRequest("/api/notes");

            notes = result.notes || [];

            renderNotes();

        } catch (error) {
            showToast(error.message, "error");
        }
    }


    // UPDATE STATISTICS
    function updateStats() {

        if (totalNotes) {
            totalNotes.textContent = notes.length;
        }

        if (pinnedNotes) {
            pinnedNotes.textContent =
                notes.filter(note => note.pinned).length;
        }

        if (favouriteNotes) {
            favouriteNotes.textContent =
                notes.filter(note => note.favourite).length;
        }
    }


    // CREATE ELEMENT SAFELY
    function createElement(tag, className, text = "") {
        const element = document.createElement(tag);

        element.className = className;
        element.textContent = text;

        return element;
    }


    // RENDER NOTES
    function renderNotes() {

        if (!notesGrid) return;

        notesGrid.replaceChildren();

        const searchText = searchInput
            ? searchInput.value.trim().toLowerCase()
            : "";

        let filteredNotes = notes.filter(note => {

            const matchesSearch =
                note.title.toLowerCase().includes(searchText) ||
                note.content.toLowerCase().includes(searchText);

            const matchesFilter =
                activeFilter === "all" ||
                (activeFilter === "pinned" && note.pinned) ||
                (activeFilter === "favourite" && note.favourite);

            return matchesSearch && matchesFilter;
        });

        updateStats();

        if (filteredNotes.length === 0) {

            if (emptyState) {
                emptyState.style.display = "block";

                const heading = emptyState.querySelector("h2");
                const paragraph = emptyState.querySelector("p");

                if (heading) {
                    heading.textContent =
                        searchText || activeFilter !== "all"
                            ? "No notes found"
                            : "No notes yet";
                }

                if (paragraph) {
                    paragraph.textContent =
                        searchText || activeFilter !== "all"
                            ? "Try another search or change your filter."
                            : "Start capturing your thoughts by creating your first note.";
                }

                if (emptyCreateBtn) {
                    emptyCreateBtn.style.display =
                        searchText || activeFilter !== "all"
                            ? "none"
                            : "inline-block";
                }
            }

            return;
        }

        if (emptyState) {
            emptyState.style.display = "none";
        }

        filteredNotes.forEach(note => {

            const card = createElement(
                "div",
                `note-card ${note.color || "purple"}`
            );

            // TOP SECTION
            const top = createElement("div", "note-card-top");

            const date = createElement(
                "span",
                "note-date",
                formatDate(note.updated_at)
            );

            const actions = createElement("div", "note-actions");

            const pinBtn = createElement(
                "button",
                "icon-button",
                note.pinned ? "📌" : "📍"
            );

            pinBtn.title = note.pinned ? "Unpin note" : "Pin note";

            pinBtn.addEventListener("click", () => {
                toggleNote(note.id, "pinned", !note.pinned);
            });

            const favouriteBtn = createElement(
                "button",
                "icon-button",
                note.favourite ? "♥" : "♡"
            );

            favouriteBtn.title = "Toggle favourite";

            favouriteBtn.addEventListener("click", () => {
                toggleNote(note.id, "favourite", !note.favourite);
            });

            actions.append(pinBtn, favouriteBtn);
            top.append(date, actions);

            // TITLE AND CONTENT
            const title = createElement(
                "h3",
                "note-title",
                note.title
            );

            const content = createElement(
                "p",
                "note-content",
                note.content
            );

            // FOOTER
            const footer = createElement("div", "note-card-footer");

            const editBtn = createElement(
                "button",
                "edit-note-btn",
                "Edit"
            );

            editBtn.addEventListener("click", () => {
                openEditModal(note);
            });

            const deleteBtn = createElement(
                "button",
                "delete-note-btn",
                "Delete"
            );

            deleteBtn.addEventListener("click", () => {
                deleteNote(note.id);
            });

            footer.append(editBtn, deleteBtn);

            card.append(top, title, content, footer);

            notesGrid.appendChild(card);
        });
    }


    // DATE FORMAT
    function formatDate(dateString) {

        if (!dateString) return "";

        const date = new Date(dateString);

        if (isNaN(date.getTime())) return "";

        return date.toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric"
        });
    }


    // OPEN NEW NOTE MODAL
    function openCreateModal() {

        if (!modal || !noteForm) return;

        noteForm.reset();

        noteId.value = "";
        noteColor.value = "purple";

        updateWordCount();

        modal.classList.add("active");

        setTimeout(() => noteTitle.focus(), 100);
    }


    // OPEN EDIT MODAL
    function openEditModal(note) {

        if (!modal) return;

        noteId.value = note.id;
        noteTitle.value = note.title;
        noteContent.value = note.content;
        noteColor.value = note.color;

        updateWordCount();

        modal.classList.add("active");

        setTimeout(() => noteTitle.focus(), 100);
    }


    // CLOSE MODAL
    function closeModal() {

        if (!modal) return;

        modal.classList.remove("active");
    }


    // CREATE OR UPDATE NOTE
    async function saveNote(event) {

        event.preventDefault();

        const id = noteId.value;

        const title = noteTitle.value.trim();
        const content = noteContent.value.trim();
        const color = noteColor.value;

        if (!title || !content) {
            showToast("Please enter both title and content.", "error");
            return;
        }

        const saveButton = document.querySelector(".save-note-btn");

        if (saveButton) {
            saveButton.disabled = true;
            saveButton.textContent = "Saving...";
        }

        try {

            if (id) {

                await apiRequest(
                    `/api/notes/${id}`,
                    "PUT",
                    { title, content, color }
                );

                showToast("Note updated successfully!");

            } else {

                await apiRequest(
                    "/api/notes",
                    "POST",
                    { title, content, color }
                );

                showToast("New note created successfully!");
            }

            closeModal();

            await loadNotes();

        } catch (error) {

            showToast(error.message, "error");

        } finally {

            if (saveButton) {
                saveButton.disabled = false;
                saveButton.textContent = "Save Note";
            }
        }
    }


    // DELETE NOTE
    async function deleteNote(id) {

        if (!confirm("Are you sure you want to delete this note?")) {
            return;
        }

        try {

            await apiRequest(`/api/notes/${id}`, "DELETE");

            showToast("Note deleted successfully!");

            await loadNotes();

        } catch (error) {

            showToast(error.message, "error");
        }
    }


    // PIN / FAVOURITE
    async function toggleNote(id, property, value) {

        try {

            await apiRequest(
                `/api/notes/${id}`,
                "PUT",
                { [property]: value }
            );

            await loadNotes();

            showToast(
                property === "pinned"
                    ? (value ? "Note pinned!" : "Note unpinned!")
                    : (value ? "Added to favourites!" : "Removed from favourites!")
            );

        } catch (error) {

            showToast(error.message, "error");
        }
    }


    // SEARCH
    if (searchInput) {
        searchInput.addEventListener("input", renderNotes);
    }


    // FILTERS
    const pinnedFilter = document.getElementById("pinnedFilter");
    const favouriteFilter = document.getElementById("favouriteFilter");

    function setFilter(filter) {

        activeFilter = filter;

        document.querySelectorAll(".sidebar-link").forEach(link => {
            link.classList.remove("active");
        });

        if (filter === "pinned" && pinnedFilter) {
            pinnedFilter.classList.add("active");
        } else if (filter === "favourite" && favouriteFilter) {
            favouriteFilter.classList.add("active");
        } else {
            const allFilter = document.getElementById("allNotesFilter");

            if (allFilter) allFilter.classList.add("active");
        }

        renderNotes();
    }

    if (pinnedFilter) {
        pinnedFilter.addEventListener("click", () => setFilter("pinned"));
    }

    if (favouriteFilter) {
        favouriteFilter.addEventListener("click", () => setFilter("favourite"));
    }

    const allNotesFilter = document.getElementById("allNotesFilter");

    if (allNotesFilter) {
        allNotesFilter.addEventListener("click", () => setFilter("all"));
    }


    // WORD COUNT
    function updateWordCount() {

        if (!noteContent || !wordCount) return;

        const words = noteContent.value.trim()
            ? noteContent.value.trim().split(/\s+/).length
            : 0;

        wordCount.textContent = `${words} words`;
    }

    if (noteContent) {
        noteContent.addEventListener("input", updateWordCount);
    }


    // EVENT LISTENERS
    if (createBtn) {
        createBtn.addEventListener("click", openCreateModal);
    }

    if (emptyCreateBtn) {
        emptyCreateBtn.addEventListener("click", openCreateModal);
    }

    if (closeBtn) {
        closeBtn.addEventListener("click", closeModal);
    }

    if (cancelBtn) {
        cancelBtn.addEventListener("click", closeModal);
    }

    if (noteForm) {
        noteForm.addEventListener("submit", saveNote);
    }

    if (modal) {
        modal.addEventListener("click", event => {
            if (event.target === modal) {
                closeModal();
            }
        });
    }

    document.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            closeModal();
        }
    });


    // PASSWORD VISIBILITY
    window.togglePassword = function (inputId, button) {

        const input = document.getElementById(inputId);

        if (!input) return;

        if (input.type === "password") {
            input.type = "text";
            button.textContent = "Hide";
        } else {
            input.type = "password";
            button.textContent = "Show";
        }
    };


    // INITIALIZE
    if (notesGrid) {
    loadNotes();
}

});