package com.aubedz.keycloak;

import jakarta.ws.rs.core.Cookie;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.jboss.logging.Logger;
import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.credential.CredentialModel;
import org.keycloak.models.UserModel;
import org.keycloak.models.credential.OTPCredentialModel;

/**
 * Signed "trusted browser" cookie (decision D-70).
 * Value = base64url(userId|otpCredentialId|epoch|expiry) . base64url(HMAC-SHA256).
 * It is valid only for the same user, the same TOTP device (resetting TOTP revokes it) and the same
 * revocation epoch (user attribute "aube_trust_epoch", bumped by "forget my browsers").
 * Key: environment variable AUBE_TRUSTED_DEVICE_KEY (≥ 32 chars). Without a key nothing is ever trusted.
 */
final class TrustedDevice {
  private static final Logger LOG = Logger.getLogger(TrustedDevice.class);
  static final String EPOCH_ATTRIBUTE = "aube_trust_epoch";
  static final long DEFAULT_DAYS = 30;

  private TrustedDevice() {}

  private static byte[] key() {
    String k = System.getenv("AUBE_TRUSTED_DEVICE_KEY");
    if (k == null || k.length() < 32) return null;
    return k.getBytes(StandardCharsets.UTF_8);
  }

  private static long days() {
    try {
      String d = System.getenv("AUBE_TRUSTED_DEVICE_DAYS");
      return d == null ? DEFAULT_DAYS : Math.max(1, Math.min(90, Long.parseLong(d)));
    } catch (NumberFormatException e) {
      return DEFAULT_DAYS;
    }
  }

  static String cookieName(UserModel user) {
    try {
      byte[] h = MessageDigest.getInstance("SHA-256").digest(user.getId().getBytes(StandardCharsets.UTF_8));
      StringBuilder sb = new StringBuilder("AUBE_TD_");
      for (int i = 0; i < 6; i++) sb.append(String.format("%02x", h[i]));
      return sb.toString();
    } catch (Exception e) {
      return "AUBE_TD";
    }
  }

  private static String otpCredentialId(UserModel user) {
    return user.credentialManager().getStoredCredentialsByTypeStream(OTPCredentialModel.TYPE).map(CredentialModel::getId).sorted().findFirst().orElse(null);
  }

  private static String epoch(UserModel user) {
    String e = user.getFirstAttribute(EPOCH_ATTRIBUTE);
    return e == null ? "0" : e;
  }

  private static String sign(byte[] key, String payload) throws Exception {
    Mac mac = Mac.getInstance("HmacSHA256");
    mac.init(new SecretKeySpec(key, "HmacSHA256"));
    return Base64.getUrlEncoder().withoutPadding().encodeToString(mac.doFinal(payload.getBytes(StandardCharsets.UTF_8)));
  }

  static boolean isTrusted(AuthenticationFlowContext ctx) {
    UserModel user = ctx.getUser();
    byte[] key = key();
    if (user == null || key == null) return false;
    String credId = otpCredentialId(user);
    if (credId == null) return false; // TOTP not configured yet: must enrol
    Cookie c = ctx.getHttpRequest().getHttpHeaders().getCookies().get(cookieName(user));
    if (c == null || c.getValue() == null) return false;
    String[] parts = c.getValue().split("\\.");
    if (parts.length != 2) return false;
    try {
      String payload = new String(Base64.getUrlDecoder().decode(parts[0]), StandardCharsets.UTF_8);
      if (!MessageDigest.isEqual(sign(key, payload).getBytes(StandardCharsets.UTF_8), parts[1].getBytes(StandardCharsets.UTF_8))) return false;
      String[] f = payload.split("\\|");
      if (f.length != 4) return false;
      long exp = Long.parseLong(f[3]);
      return f[0].equals(user.getId()) && f[1].equals(credId) && f[2].equals(epoch(user)) && exp > System.currentTimeMillis() / 1000L;
    } catch (Exception e) {
      return false;
    }
  }

  static void remember(AuthenticationFlowContext ctx) {
    UserModel user = ctx.getUser();
    byte[] key = key();
    if (user == null) return;
    if (key == null) {
      LOG.warn("AUBE_TRUSTED_DEVICE_KEY missing or too short: browsers are never remembered");
      return;
    }
    String credId = otpCredentialId(user);
    if (credId == null) return;
    long maxAge = days() * 86400L;
    long exp = System.currentTimeMillis() / 1000L + maxAge;
    try {
      String payload = user.getId() + "|" + credId + "|" + epoch(user) + "|" + exp;
      String value = Base64.getUrlEncoder().withoutPadding().encodeToString(payload.getBytes(StandardCharsets.UTF_8)) + "." + sign(key, payload);
      String base = ctx.getUriInfo().getBaseUri().getPath();
      if (!base.endsWith("/")) base = base + "/";
      String path = base + "realms/" + ctx.getRealm().getName() + "/";
      boolean secure = "https".equalsIgnoreCase(ctx.getUriInfo().getBaseUri().getScheme());
      String header = cookieName(user) + "=" + value + "; Max-Age=" + maxAge + "; Path=" + path + "; HttpOnly; SameSite=Lax" + (secure ? "; Secure" : "");
      ctx.getSession().getContext().getHttpResponse().addHeader("Set-Cookie", header);
    } catch (Exception e) {
      LOG.warn("could not set the trusted-browser cookie", e);
    }
  }
}
