// Plain old JavaScript, because it must run where the app itself cannot: a very old browser, or a program file that did not arrive
// A computer's browser sees the landing page first. Phones, the installed app and any link with a query open the coach
if (location.pathname === '/' && !location.search && matchMedia('(min-width: 900px) and (pointer: fine)').matches && !matchMedia('(display-mode: standalone)').matches) location.replace('/welcome.html');

(function () {
  function failed() {
    var main = document.querySelector('main');
    if (!main || main.getAttribute('data-screen') !== 'loading') return;
    document.getElementById('title').textContent = 'Roz Thoda did not load';
    document.getElementById('note').textContent = 'Check your internet and try again. If it still does not open, update your browser. / इंटरनेट देखकर फिर कोशिश कीजिए। / इंटरनेट तपासा, मग पुन्हा प्रयत्न करा. / ইন্টারনেট দেখে আবার চেষ্টা করুন। / ఇంటర్నెట్ తనిఖీ చేసి మళ్లీ ప్రయత్నించండి.';
    var button = document.createElement('button');
    button.textContent = 'Try again / फिर कोशिश करें / पुन्हा प्रयत्न करा / আবার চেষ্টা করুন / మళ్లీ ప్రయత్నించండి';
    button.onclick = function () { location.reload(); };
    document.getElementById('actions').innerHTML = '';
    document.getElementById('actions').appendChild(button);
  }
  window.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') failed(); }, true);
  setTimeout(failed, 25000);
})();

// Opens without internet the next time, and can be installed
if ('serviceWorker' in navigator) window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () {}); });

// Chrome offers to install before the app has loaded, so the offer is kept here
window.addEventListener('beforeinstallprompt', function (e) {
  e.preventDefault();
  window.installOffer = e;
  window.dispatchEvent(new Event('installoffer'));
});
