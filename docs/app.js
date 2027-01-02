// Compatibility for clients that still have the previous index.html.
const dashboardBundle = document.createElement('script')
dashboardBundle.src = './assets/app.js?v=73'
document.head.append(dashboardBundle)
