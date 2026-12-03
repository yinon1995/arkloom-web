export function initContactForm() {
  const form = document.querySelector('[data-contact-form]');
  if (!form) return;

  const message = form.elements.namedItem('message');
  const submit = form.querySelector('button[type="submit"]');
  const status = form.querySelector('[role="status"]');

  message.addEventListener('input', () => message.setCustomValidity(''));
  form.addEventListener('submit', (event) => {
    if (submit.disabled) {
      event.preventDefault();
      return;
    }
    if (!message.value.trim()) {
      event.preventDefault();
      message.setCustomValidity('יש לכתוב הודעה לפני השליחה.');
      message.reportValidity();
      return;
    }
    submit.disabled = true;
    status.textContent = 'שולחים את הפנייה. ייתכן שתופיע בדיקת אבטחה.';
  });

  window.addEventListener('pageshow', () => {
    submit.disabled = false;
    status.textContent = '';
  });
}
