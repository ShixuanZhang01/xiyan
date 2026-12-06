(() => {
  'use strict';

  const gate = document.getElementById('login-gate');
  const app = document.getElementById('xiyan-app');
  const status = document.getElementById('auth-status');
  const signIn = document.getElementById('auth-signin');
  const signOut = document.getElementById('auth-signout');
  const account = document.getElementById('auth-account');
  const config = window.XIYAN_AUTH_CONFIG;
  if (!gate || !app || !status || !signIn) return;

  const redirectUri = new URL('./', location.href).href;
  const query = new URLSearchParams(location.search);
  const isCallback = query.has('state') && (query.has('code') || query.has('error'));
  const authOptions = { redirect_uri: redirectUri, scope: 'openid profile email' };
  let auth;

  function show(message, canSignIn) {
    status.textContent = message;
    signIn.disabled = !canSignIn;
  }

  function loadSdk() {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://cdn.auth0.com/js/auth0-spa-js/2.0/auth0-spa-js.production.js';
      script.onload = () => resolve();
      script.onerror = reject;
      document.head.append(script);
    });
  }

  signIn.addEventListener('click', async () => {
    if (!auth) return;
    show('正在打开登录页…', false);
    try {
      await auth.loginWithRedirect({
        authorizationParams: { ...authOptions, connection: config.connection, prompt: 'login' },
        appState: { hash: location.hash }
      });
    } catch {
      show('登录页暂时打不开，请联网后重试。', true);
    }
  });

  signOut?.addEventListener('click', async () => {
    app.hidden = true;
    gate.hidden = false;
    show('正在退出登录…', false);
    try {
      await auth.logout({ logoutParams: { returnTo: redirectUri } });
    } catch {
      show('退出请求没完成，请联网后重新打开。', false);
    }
  });

  async function init() {
    if (config?.enabled === false) {
      await window.startXiyanApp();
      gate.hidden = true;
      app.hidden = false;
      return;
    }
    if (!config || !/^[a-z\d-]+(?:\.[a-z\d-]+)+$/i.test(config.domain ?? '') ||
        !config.clientId?.trim() || !config.ownerSubject?.trim() || !config.connection?.trim()) {
      show('登录服务尚未连接。此页面预览不会读取账号或记录。', false);
      return;
    }

    if (!window.isSecureContext) {
      show('请通过 HTTPS 打开《熄炎》后登录。', false);
      return;
    }

    show('正在连接登录服务…', false);
    let hash = location.hash;
    try {
      await loadSdk();
      auth = new window.auth0.Auth0Client({
        domain: config.domain,
        clientId: config.clientId,
        authorizationParams: authOptions,
        cacheLocation: 'memory',
        authorizeTimeoutInSeconds: 8
      });
      if (isCallback) {
        const { appState } = await auth.handleRedirectCallback();
        if (/^#[a-z]+$/i.test(appState?.hash ?? '')) hash = appState.hash;
      } else {
        await auth.checkSession();
      }
    } catch {
      show('连接或登录未完成。请检查网络，然后重试。', Boolean(auth));
      return;
    } finally {
      if (isCallback) history.replaceState(null, '', redirectUri + hash);
    }

    const user = await auth.getUser();
    if (user?.sub === config.ownerSubject && user.email_verified === true) {
      try {
        await window.startXiyanApp();
        if (account) account.hidden = false;
        gate.hidden = true;
        app.hidden = false;
      } catch {
        show('登录成功，但记录页加载失败。请刷新后重试。', true);
      }
    } else {
      const message = user?.sub === config.ownerSubject
        ? '请先验证账号绑定的邮箱，再重新登录。'
        : user ? '此账号没有访问权限。请使用《熄炎》绑定的账号。' : '在下一页输入你的登录 ID 和密码。';
      show(message, true);
    }
  }

  init().catch(() => show('登录服务暂时不可用，请刷新重试。', Boolean(auth)));
})();
