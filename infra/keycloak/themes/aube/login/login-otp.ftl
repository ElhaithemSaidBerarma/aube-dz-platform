<#import "template.ftl" as layout>
<@layout.registrationLayout displayMessage=!messagesPerField.existsError('totp'); section>
  <#if section = "header">
    ${msg("loginTotpTitle")}
  <#elseif section = "form">
    <form id="kc-otp-login-form" action="${url.loginAction}" method="post">
      <#if otpLogin.userOtpCredentials?size gt 1>
        <div class="aube-otp-devices">
          <#list otpLogin.userOtpCredentials as otpCredential>
            <label class="aube-otp-device">
              <input type="radio" name="selectedCredentialId" value="${otpCredential.id}" <#if otpCredential.id == otpLogin.selectedCredentialId>checked</#if>>
              <span>${otpCredential.userLabel!msg("loginTotpTitle")}</span>
            </label>
          </#list>
        </div>
      </#if>
      <div>
        <label for="otp">${msg("loginOtpOneTime")}</label>
        <input id="otp" name="otp" autocomplete="one-time-code" type="text" inputmode="numeric" pattern="[0-9]*" maxlength="6" autofocus
               aria-invalid="<#if messagesPerField.existsError('totp')>true</#if>">
        <#if messagesPerField.existsError('totp')>
          <span id="input-error-otp-code" aria-live="polite">${kcSanitize(messagesPerField.get('totp'))?no_esc}</span>
        </#if>
      </div>
      <p class="aube-hint">${msg("aubeTrustedHint")}</p>
      <input id="kc-login" name="login" type="submit" value="${msg("doLogIn")}">
    </form>
  </#if>
</@layout.registrationLayout>
