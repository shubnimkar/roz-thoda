// Plain old JavaScript, because it must run where the app itself cannot: a very old browser, or a program file that did not arrive
(function () {
  function failed() {
    var main = document.querySelector('main');
    if (!main || main.getAttribute('data-screen') !== 'loading') return;
    document.getElementById('title').textContent = 'Roz Thoda did not load';
    document.getElementById('note').textContent = 'Check your internet and try again. If it still does not open, update your browser. / इंटरनेट देखकर फिर कोशिश कीजिए। / इंटरनेट तपासा, मग पुन्हा प्रयत्न करा.';
    var button = document.createElement('button');
    button.textContent = 'Try again / फिर कोशिश करें / पुन्हा प्रयत्न करा';
    button.onclick = function () { location.reload(); };
    document.getElementById('actions').innerHTML = '';
    document.getElementById('actions').appendChild(button);
  }
  window.addEventListener('error', function (e) { if (e.target && e.target.tagName === 'SCRIPT') failed(); }, true);
  setTimeout(failed, 25000);
})();
