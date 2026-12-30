/** Public sample preview. It never creates a student account. */
CC.page("login", function () {
  "use strict";
  CC.utils.$("#open-preview").addEventListener("click", function () {
    CC.auth.preview();
    if (!CC.auth.current()) {
      CC.ui.toast("Enable browser storage to use the sample profile.", { type: "error" });
      return;
    }
    var next = CC.utils.getParam("next") || "";
    window.location.href = /^[\w-]+\.html(\?[\w=&%.-]*)?$/.test(next) ? next : "campus-hub.html";
  });
});
