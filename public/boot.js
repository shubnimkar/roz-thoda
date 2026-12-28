// Plain old JavaScript, because it must run where the app itself cannot: a very old browser, or a program file that did not arrive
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
