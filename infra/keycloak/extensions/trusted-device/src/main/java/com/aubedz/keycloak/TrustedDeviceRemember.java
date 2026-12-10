package com.aubedz.keycloak;

import java.util.List;
import org.keycloak.Config;
import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.authentication.Authenticator;
import org.keycloak.authentication.AuthenticatorFactory;
import org.keycloak.models.AuthenticationExecutionModel;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;
import org.keycloak.provider.ProviderConfigProperty;

/** Placed right after the OTP form: marks this browser as trusted for 30 days. */
public class TrustedDeviceRemember implements Authenticator, AuthenticatorFactory {
  public static final String ID = "aube-remember-browser";
  private static final TrustedDeviceRemember SINGLETON = new TrustedDeviceRemember();

  @Override
  public void authenticate(AuthenticationFlowContext context) {
    TrustedDevice.remember(context);
    context.success();
  }

  @Override public void action(AuthenticationFlowContext context) { context.success(); }
  @Override public boolean requiresUser() { return true; }
  @Override public boolean configuredFor(KeycloakSession session, RealmModel realm, UserModel user) { return true; }
  @Override public void setRequiredActions(KeycloakSession session, RealmModel realm, UserModel user) {}
  @Override public void close() {}

  // ---- factory
  @Override public String getId() { return ID; }
  @Override public String getDisplayType() { return "AUBE remember browser (30 days)"; }
  @Override public String getReferenceCategory() { return "otp"; }
  @Override public String getHelpText() { return "Sets the signed trusted-browser cookie after a successful OTP."; }
  @Override public boolean isConfigurable() { return false; }
  @Override public AuthenticationExecutionModel.Requirement[] getRequirementChoices() {
    return new AuthenticationExecutionModel.Requirement[] { AuthenticationExecutionModel.Requirement.REQUIRED, AuthenticationExecutionModel.Requirement.DISABLED };
  }
  @Override public boolean isUserSetupAllowed() { return false; }
  @Override public List<ProviderConfigProperty> getConfigProperties() { return List.of(); }
  @Override public Authenticator create(KeycloakSession session) { return SINGLETON; }
  @Override public void init(Config.Scope config) {}
  @Override public void postInit(KeycloakSessionFactory factory) {}
}
