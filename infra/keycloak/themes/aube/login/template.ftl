<#-- AUBE DZ login layout (Stitch ADM-01): night top bar, indigo-headed card, mist page. -->
<#macro registrationLayout bodyClass="" displayInfo=false displayMessage=true displayRequiredFields=false showAnotherWayIfPresent=true>
<#assign lang = (locale.currentLanguageTag)!"ar">
<!DOCTYPE html>
<html lang="${lang}" dir="<#if lang?starts_with('ar')>rtl<#else>ltr</#if>">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="noindex, nofollow">
  <title>${msg("loginTitle", (realm.displayName!'AUBE DZ'))}</title>
  <link rel="icon" type="image/svg+xml" href="${url.resourcesPath}/img/favicon.svg">
  <#if properties.styles?has_content>
    <#list properties.styles?split(' ') as style><link href="${url.resourcesPath}/${style}" rel="stylesheet"></#list>
  </#if>
  <#if properties.scripts?has_content>
    <#list properties.scripts?split(' ') as script><script src="${url.resourcesPath}/${script}" type="text/javascript"></script></#list>
  </#if>
  <#if scripts??>
    <#list scripts as script><script src="${script}" type="text/javascript"></script></#list>
  </#if>
</head>
<body class="aube-body ${bodyClass}">
  <header class="aube-topbar">
    <span class="aube-internal">
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v6c0 4.5-3 7.8-7 9-4-1.2-7-4.5-7-9V6z"/><rect x="9.5" y="10.5" width="5" height="4" rx="1"/><path d="M10.5 10.5V9a1.5 1.5 0 0 1 3 0v1.5"/></svg>
      <span>${msg("aubeInternal")}</span>
    </span>
    <#if realm.internationalizationEnabled && locale.supported?size gt 1>
      <nav class="aube-lang" aria-label="Language">
        <#list locale.supported as l>
          <a href="${l.url}" class="<#if l.languageTag == lang>active</#if>" lang="${l.languageTag}">${l.languageTag?upper_case}</a>
        </#list>
      </nav>
    </#if>
  </header>

  <main class="aube-main">
    <div class="aube-card">
      <div class="aube-card-head">
        <img src="${url.resourcesPath}/img/logo_fr_neg.svg" alt="AUBE DZ" width="164" height="36">
        <div class="aube-card-head-text"><strong>ADMIN PORTAL</strong><span>Keycloak SSO</span></div>
      </div>
      <div class="aube-card-body">
        <h1 id="kc-page-title"><#nested "header"></h1>
        <p class="aube-subtitle">${msg("aubeSubtitle")}</p>

        <#if displayMessage && message?has_content && (message.type != 'warning' || !isAppInitiatedAction??)>
          <div class="aube-alert aube-alert-${message.type}" role="alert">${kcSanitize(message.summary)?no_esc}</div>
        </#if>

        <#nested "form">

        <#if auth?has_content && auth.showTryAnotherWayLink() && showAnotherWayIfPresent>
          <form id="kc-select-try-another-way-form" action="${url.loginAction}" method="post">
            <input type="hidden" name="tryAnotherWay" value="on">
            <a href="#" class="aube-link" onclick="document.forms['kc-select-try-another-way-form'].submit();return false;">${msg("doTryAnotherWay")}</a>
          </form>
        </#if>

        <#if displayInfo>
          <div class="aube-info"><#nested "info"></div>
        </#if>
      </div>
    </div>
    <p class="aube-foot">AUBE DZ INVEST PRO — ${msg("aubeFooter")}</p>
  </main>
</body>
</html>
</#macro>
