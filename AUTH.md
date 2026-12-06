# 《熄炎》个人账号登录

这套配置用于现有 GitHub Pages 版。首页跳转到 Auth0 的登录页，使用自选的登录 ID 和密码。忘记密码时走同一页面的 **Forgot password?**，重设链接只发给账号绑定的邮箱。

## 连接账号

1. 在 [Auth0 Dashboard](https://manage.auth0.com/) 创建一个 **Single Page Application**。将 **Allowed Callback URLs**、**Allowed Logout URLs** 和 **Application Login URI** 设为 `https://shixuanzhang01.github.io/xiyan/`，**Allowed Web Origins** 设为 `https://shixuanzhang01.github.io`。若使用预览站，另加它精确的地址。
2. 给应用启用一个数据库连接，打开 **Requires Username**。只供自己使用时，关闭公开注册，在 Auth0 后台创建你的账号，填写想用的 ID、密码和恢复邮箱，并验证邮箱。Auth0 的 ID 和密码政策仍适用。《熄炎》没有额外的字符规则。密码可设为仅要求长度，不强制大小写、数字和符号混用。 [数据库连接说明](https://dev.auth0.com/docs/connections/database) · [密码规则](https://auth0.com/docs/authenticate/database-connections/password-options)
3. 把应用的 **Domain**、**Client ID**、数据库连接名和账号页面的 **User ID** 填到 [auth-config.js](./auth-config.js)，User ID 对应 `ownerSubject`。这些是公开配置值。不要把密码、Client Secret 或邮箱写入静态站点。
4. 在预览分支的 `auth-config.js` 把 `enabled` 改为 `true`，检查 Auth0 启用的邮件服务是否能送达你的邮箱。把密码重设链接的有效期设短，例如 15 分钟。先在预览站测一遍登录、退出和 **Forgot password?**，收到邮件后完成重设，再用新密码登录，并确认原来的手机记录仍可读取。 [密码重设说明](https://support.auth0.com/center/s/article/Configuration-guidance-for-a-password-reset-flow-using-the-Change-Password-Email-Link)
5. 验证通过后，把启用配置合并到 GitHub Pages 的发布分支，更新 `sw.js` 中的缓存版本，并用原来的手机主屏幕图标打开一次，等新版加载。

登录可用时，应用只为已验证邮箱的指定账号初始化。浏览器原有记录和 GitHub 同步设置仍保存在原来的位置。这道门保护日常界面访问。还应使用设备锁保护能直接访问浏览器存储的情况。重新打开 App 时可能需要联网登录；已打开期间失去网络，原有本地记录流程可以继续使用。

默认 `enabled: false`，首页按原来的方式打开。启用前请确认配置完整。启用后缺少配置会停在登录页。
