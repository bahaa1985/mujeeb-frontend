if (window.location.pathname !== '/' && window.location.pathname !== '/index.html') {
  void import('./main.tsx')
}
