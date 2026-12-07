class ContactRequest {
    constructor({ name, email, topic, message, consent }) {
        this.name = name;
        this.email = email;
        this.topic = topic;
        this.message = message;
        this.consent = consent;
        this.createdAt = new Date();
    }

    toJSON() {
        return {
            name: this.name,
            email: this.email,
            topic: this.topic,
            message: this.message,
            consent: this.consent,
            createdAt: this.createdAt.toISOString()
        };
    }

    print() {
        console.log("НОВАЯ ЗАЯВКА С САЙТА КОФЕЙНИ «АРОМАТ»");
        console.log(`Имя:       ${this.name}`);
        console.log(`E-mail:    ${this.email}`);
        console.log(`Тема:      ${this.topic}`);
        console.log(`Сообщение: ${this.message}`);
        console.log(`Согласие:  ${this.consent ? "да" : "нет"}`);
        console.log(`Дата:      ${this.createdAt.toLocaleString("ru-RU")}`);
    }
}

const API_BASE = "http://localhost:3001";
const CONTACTS_REFRESH_MS = 5 * 60 * 1000;

function initForm() {
    const form = document.getElementById("contact-form");
    if (!form) return;

    const formStatus = document.getElementById("form-status");
    const submitButton = document.getElementById("submit-button");
    const touched = new Set();

    const fieldConfigs = {
        name: {
            input: form.querySelector("#name"),
            hint: document.getElementById("name-hint"),
            validate(input) {
                const value = input.value.trim();
                if (!value) return "Введите имя.";
                if (value.length < 2) return "Имя должно содержать минимум 2 символа.";
                return "";
            }
        },
        email: {
            input: form.querySelector("#email"),
            hint: document.getElementById("email-hint"),
            validate(input) {
                const value = input.value.trim();
                if (!value) return "Введите e-mail.";
                if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
                    return "Введите корректный e-mail, например you@example.com.";
                }
                return "";
            }
        },
        topic: {
            input: form.querySelector("#topic"),
            hint: document.getElementById("topic-hint"),
            validate(input) {
                return input.value ? "" : "Выберите тему обращения.";
            }
        },
        message: {
            input: form.querySelector("#message"),
            hint: document.getElementById("message-hint"),
            validate(input) {
                const value = input.value.trim();
                if (!value) return "Введите сообщение.";
                if (value.length < 10) {
                    return "Сообщение должно содержать минимум 10 символов.";
                }
                return "";
            }
        },
        consent: {
            input: form.querySelector("#consent"),
            hint: document.getElementById("consent-hint"),
            validate(input) {
                return input.checked
                    ? ""
                    : "Подтвердите согласие на обработку персональных данных.";
            }
        }
    };

    function setFieldState(config, message, state) {
        config.hint.textContent = message;
        config.hint.classList.toggle("contact-form__hint--error", state === "error");
        config.hint.classList.toggle("contact-form__hint--success", state === "success");

        config.input.classList.toggle("is-invalid", state === "error");
        config.input.classList.toggle("is-valid", state === "success");
        config.input.setAttribute("aria-invalid", state === "error" ? "true" : "false");
    }

    function validateField(key, showSuccess) {
        const config = fieldConfigs[key];
        const error = config.validate(config.input);

        if (error) {
            setFieldState(config, error, "error");
            return false;
        }

        if (showSuccess) {
            const filled = config.input.type === "checkbox"
                ? config.input.checked
                : String(config.input.value).trim() !== "";

            setFieldState(config, filled ? "Всё верно." : "", filled ? "success" : "");
        } else {
            setFieldState(config, "", "");
        }

        return true;
    }

    Object.entries(fieldConfigs).forEach(([key, config]) => {
        const eventName = config.input.type === "checkbox" || config.input.tagName === "SELECT"
            ? "change"
            : "input";

        config.input.addEventListener(eventName, () => {
            touched.add(key);
            validateField(key, true);
        });

        config.input.addEventListener("blur", () => {
            touched.add(key);
            validateField(key, true);
        });
    });

    form.addEventListener("submit", async (event) => {
        event.preventDefault();

        formStatus.textContent = "";
        formStatus.className = "form-status";

        let firstInvalid = null;

        Object.keys(fieldConfigs).forEach((key) => {
            touched.add(key);
            const isValid = validateField(key, false);

            if (!isValid && !firstInvalid) {
                firstInvalid = fieldConfigs[key].input;
            }
        });

        if (firstInvalid) {
            firstInvalid.focus();
            formStatus.textContent = "Проверьте выделенные поля.";
            formStatus.classList.add("form-status--error");
            return;
        }

        const data = new FormData(form);

        const request = new ContactRequest({
            name: data.get("name").trim(),
            email: data.get("email").trim(),
            topic: data.get("topic"),
            message: data.get("message").trim(),
            consent: data.get("consent") === "on"
        });

        submitButton.disabled = true;
        formStatus.textContent = "Отправка заявки…";
        formStatus.className = "form-status";

        try {
            const response = await fetch(`${API_BASE}/requests`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify(request)
            });

            if (!response.ok) {
                throw new Error(`Сервер вернул статус ${response.status}`);
            }

            request.print();

            form.reset();
            touched.clear();
            Object.values(fieldConfigs).forEach((config) => {
                setFieldState(config, "", "");
            });

            formStatus.textContent = "Заявка успешно отправлена.";
            formStatus.className = "form-status form-status--success";
        } catch (error) {
            console.error("Ошибка отправки формы:", error);
            formStatus.textContent = "Не удалось отправить заявку. Убедитесь, что mock-json-server запущен на http://localhost:3001.";
            formStatus.className = "form-status form-status--error";
        } finally {
            submitButton.disabled = false;
        }
    });
}

function initContacts() {
    const tbody = document.getElementById("info-table-body");
    const statusEl = document.getElementById("info-status");

    if (!tbody || !statusEl) return;

    const fallbackContacts = [
        { label: "Адрес", value: "г. Самара, ул. Кофейная, д. 12" },
        { label: "Телефон", value: "+7 (495) 123-45-67" },
        { label: "E-mail", value: "hello@aromat-coffee.ru" },
        { label: "Часы работы", value: "Ежедневно с 08:00 до 22:00" }
    ];

    function renderContacts(items) {
        tbody.replaceChildren();

        items.forEach((item) => {
            const tr = document.createElement("tr");
            const th = document.createElement("th");
            const td = document.createElement("td");

            th.textContent = item.label ?? "";
            td.textContent = item.value ?? "";

            tr.append(th, td);
            tbody.append(tr);
        });
    }

    async function loadContacts() {
        statusEl.textContent = "Обновление данных…";
        statusEl.className = "data-status";

        try {
            const response = await fetch(`${API_BASE}/contacts`, {
                cache: "no-store"
            });

            if (!response.ok) {
                throw new Error(`Сервер вернул статус ${response.status}`);
            }

            const items = await response.json();

            if (!Array.isArray(items) || items.length === 0) {
                throw new Error("Сервер вернул пустой список контактов");
            }

            renderContacts(items);

            statusEl.textContent = `Данные обновлены в ${new Date().toLocaleTimeString("ru-RU")}.`;
            statusEl.className = "data-status data-status--success";
        } catch (error) {
            console.error("Ошибка загрузки контактов:", error);

            renderContacts(fallbackContacts);

            statusEl.textContent = "Не удалось получить данные с сервера. Показаны локальные значения.";
            statusEl.className = "data-status data-status--error";
        }
    }

    loadContacts();
    setInterval(loadContacts, CONTACTS_REFRESH_MS);
}

document.addEventListener("DOMContentLoaded", () => {
    initForm();
    initContacts();
});