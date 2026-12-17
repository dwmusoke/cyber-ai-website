(() => {
  const header = document.getElementById('site-header');
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('nav-menu');
  const form = document.getElementById('contact-form');
  const note = document.getElementById('form-note');

  const onScroll = () => { if (header) header.classList.toggle('scrolled', window.scrollY > 10); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) { entry.target.classList.add('visible'); io.unobserve(entry.target); }
      }
    }, { threshold: 0.12, rootMargin: '0px 0px -8% 0px' });
    revealEls.forEach((el) => io.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add('visible'));
  }

  const closeMenu = () => { if (!menu || !toggle) return; menu.classList.remove('open'); toggle.setAttribute('aria-expanded', 'false'); toggle.setAttribute('aria-label', 'Open menu'); };
  if (toggle && menu) {
    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    menu.querySelectorAll('a').forEach((link) => link.addEventListener('click', closeMenu));
    document.addEventListener('click', (e) => { if (!menu.classList.contains('open')) return; if (menu.contains(e.target) || toggle.contains(e.target)) return; closeMenu(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeMenu(); });
  }

  if (form) {
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = new FormData(form);
      const get = (key) => String(data.get(key) || '').trim();
      const name = get('name');
      const interest = get('interest') || 'General enquiry';
      const subject = `Website enquiry: ${interest}`;
      const body = [
        `Name: ${name}`,
        `Email: ${get('email')}`,
        get('company') ? `Company: ${get('company')}` : '',
        `Interest: ${interest}`,
        '',
        get('message'),
      ].filter(Boolean).join('\n');
      const mailto = `mailto:dmusoke@benboydconsult.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
      window.location.href = mailto;
      if (note) note.textContent = `Thanks${name ? ', ' + name : ''}! Your email app should open with your request ready to send. If it doesn't, email dmusoke@benboydconsult.com or call +256 776 182 027.`;
      form.reset();
    });
  }
})();
