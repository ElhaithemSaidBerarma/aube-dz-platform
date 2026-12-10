package com.aubedz.keycloak;

import java.util.List;
import org.keycloak.Config;
import org.keycloak.authentication.AuthenticationFlowContext;
import org.keycloak.authentication.authenticators.conditional.ConditionalAuthenticator;
import org.keycloak.authentication.authenticators.conditional.ConditionalAuthenticatorFactory;
import org.keycloak.models.AuthenticationExecutionModel;
import org.keycloak.models.KeycloakSession;
import org.keycloak.models.KeycloakSessionFactory;
import org.keycloak.models.RealmModel;
import org.keycloak.models.UserModel;
import org.keycloak.provider.ProviderConfigProperty;

/** Condition true = this browser is NOT trusted → the OTP sub-flow runs. */
public class TrustedDeviceCondition implements ConditionalAuthenticator, ConditionalAuthenticatorFactory {
  public static final String ID = "aube-browser-not-trusted";
  private static final TrustedDeviceCondition SINGLETON = new TrustedDeviceCondition();

  @Override
  public boolean matchCondition(AuthenticationFlowContext context) {
    return !TrustedDevice.isTrusted(context);
  }

  @Override public void action(AuthenticationFlowContext context) {}
  @Override public boolean requiresUser() { return true; }
  @Override public void setRequiredActions(KeycloakSession session, RealmModel realm, UserModel user) {}
  @Override public void close() {}

  // ---- factory
  @Override public String getId() { return ID; }
  @Override public String getDisplayType() { return "Condition - AUBE browser not trusted"; }
  @Override public String getHelpText() { return "True unless the browser carries a valid AUBE trusted-browser cookie for this user and TOTP device."; }
  @Override public boolean isConfigurable() { return false; }
  @Override public AuthenticationExecutionModel.Requirement[] getRequirementChoices() {
    return new AuthenticationExecutionModel.Requirement[] { AuthenticationExecutionModel.Requirement.REQUIRED, AuthenticationExecutionModel.Requirement.DISABLED };
  }
  @Override public boolean isUserSetupAllowed() { return false; }
  @Override public List<ProviderConfigProperty> getConfigProperties() { return List.of(); }
  @Override public ConditionalAuthenticator getSingleton() { return SINGLETON; }
  @Override public void init(Config.Scope config) {}
  @Override public void postInit(KeycloakSessionFactory factory) {}
}
