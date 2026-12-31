import { biometricCopy } from "../i18n/biometrics";
import { deviceCopy } from "../i18n/devices";
import { motionLayout, motionOptions } from "../components/RouteMotion";
import { GuestNotificationsScreen } from "../screens/GuestNotificationsScreen";
import { PolicyScreen } from "../screens/PolicyScreen";
import { GuestQuestionScreen } from "../screens/GuestQuestionScreen";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { useCallback, useEffect, useRef } from "react";
import { View } from "react-native";
import { StatusBar } from "expo-status-bar";

import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTheme } from "../context/ThemeContext";
import { TOAST_PRIORITY, useToast } from "../context/ToastContext";
import { AuthChoiceScreen } from "../screens/AuthChoiceScreen";
import { PrivateFactChecksScreen } from "../screens/PrivateFactChecksScreen";
import { staffRole } from "../utils/privateFactCheck";
import { HomeScreen } from "../screens/HomeScreen";
import { InitializationFailureScreen } from "../screens/InitializationFailureScreen";
import { OfficialVaccineInfoScreen } from "../screens/OfficialVaccineInfoScreen";
import { ResourcesScreen } from "../screens/ResourcesScreen";
import { VaccineArticleDetailScreen } from "../screens/VaccineArticleDetailScreen";
import { LoginScreen } from "../screens/LoginScreen";
import { PasswordResetScreen } from "../screens/PasswordResetScreen";
import { PasswordResetConfirmScreen } from "../screens/PasswordResetConfirmScreen";
import { RegisterScreen } from "../screens/RegisterScreen";
import { VerifyEmailScreen } from "../screens/VerifyEmailScreen";
import { InvitationAcceptScreen } from "../screens/InvitationAcceptScreen";
import { DeviceManagementScreen } from "../screens/DeviceManagementScreen";
import { AccountScreen } from "../screens/AccountScreen";
import { EditPersonalDetailsScreen } from "../screens/EditPersonalDetailsScreen";
import { IdeasScreen } from "../screens/IdeasScreen";
import { SettingsScreen } from "../screens/SettingsScreen";
import { HelpSupportScreen } from "../screens/HelpSupportScreen";
import { NotificationInboxScreen } from "../screens/NotificationInboxScreen";
import { NotificationSettingsScreen } from "../screens/NotificationSettingsScreen";
import { AdminAccessDeniedScreen } from "../screens/AdminAccessDeniedScreen";
import { AdminAuditScreen } from "../screens/AdminAuditScreen";
import { AdminDashboardScreen } from "../screens/AdminDashboardScreen";
import { AdminInvitationDetailScreen } from "../screens/AdminInvitationDetailScreen";
import { AdminInvitationsScreen } from "../screens/AdminInvitationsScreen";
import { AdminInviteScreen } from "../screens/AdminInviteScreen";
import { AdminNarrativeImportScreen } from "../screens/AdminNarrativeImportScreen";
import { AdminPermissionsScreen } from "../screens/AdminPermissionsScreen";
import { AdminRoleDetailScreen } from "../screens/AdminRoleDetailScreen";
import { AdminRolesScreen } from "../screens/AdminRolesScreen";
import { AdminUserDetailScreen } from "../screens/AdminUserDetailScreen";
import { AdminUsersScreen } from "../screens/AdminUsersScreen";
import { FaqDesk } from "../screens/FaqScreens";
import { ArticleReportsScreen } from "../screens/ArticleReportScreens";
import { mayReport } from "../utils/articleReports";
import { AdminVaccineContentScreen } from "../screens/AdminVaccineContentScreen";
import { SessionExpiredScreen } from "../screens/SessionExpiredScreen";
import { NarrativeListScreen } from "../screens/NarrativeListScreen";
import { NarrativeComposerScreen } from "../screens/NarrativeComposerScreen";
import { NarrativeDetailScreen } from "../screens/NarrativeDetailScreen";
import { NarrativeHistoryScreen } from "../screens/NarrativeHistoryScreen";
import { TrackNarrativeScreen } from "../screens/TrackNarrativeScreen";
import { ApprovedNarrativesScreen } from "../screens/ApprovedNarrativesScreen";
import { QuestionComposerScreen } from "../screens/QuestionComposerScreen";
import { QuestionDetailScreen } from "../screens/QuestionDetailScreen";
import { QuestionListScreen } from "../screens/QuestionListScreen";
import { QuestionReviewQueueScreen } from "../screens/QuestionReviewQueueScreen";
import { QuestionReviewDetailScreen } from "../screens/QuestionReviewDetailScreen";
import { AnalysisAboutScreen } from "../screens/AnalysisAboutScreen";
import { AnalysisExplanationScreen } from "../screens/AnalysisExplanationScreen";
import { AnalysisGlobalExplanationScreen } from "../screens/AnalysisGlobalExplanationScreen";
import { AnalysisInsightsScreen } from "../screens/AnalysisInsightsScreen";
import { AnalysisPredictionScreen } from "../screens/AnalysisPredictionScreen";
import { AnalysisResultsScreen } from "../screens/AnalysisResultsScreen";
import { ReviewQueueScreen } from "../screens/ReviewQueueScreen";
import { ReviewDetailScreen } from "../screens/ReviewDetailScreen";
import { ReviewHistoryScreen } from "../screens/ReviewHistoryScreen";
import { WelcomeScreen } from "../screens/WelcomeScreen";
import { FullScreenLoader } from "../components/StateView";
import {
  BottomTabBar,
  isMainRoute,
  isPublicMainRoute,
} from "../components/BottomTabBar";

const Stack = createNativeStackNavigator();

function withAuthenticatedShell(ScreenComponent) {
  return function AuthenticatedShell(props) {
    const { user } = useAuth();
    const routeName = props.route?.name;
    const primaryRoute =
      user?.role === "reviewer"
        ? "ReviewQueue"
        : user?.role === "chw"
          ? "PrivateFactChecks"
          : user?.role === "administrator"
            ? "Admin"
            : "NarrativeList";
    return (
      <View style={{ flex: 1 }}>
        <ScreenComponent {...props} />
        {isMainRoute(routeName, primaryRoute) ? (
          <BottomTabBar
            navigation={props.navigation}
            primaryRoute={primaryRoute}
            routeName={routeName}
          />
        ) : null}
      </View>
    );
  };
}

function withPublicShell(ScreenComponent) {
  return function PublicShell(props) {
    const routeName = props.route?.name;
    return (
      <View style={{ flex: 1 }}>
        <ScreenComponent {...props} />
        {isPublicMainRoute(routeName) ? (
          <BottomTabBar
            guest
            navigation={props.navigation}
            routeName={routeName}
          />
        ) : null}
      </View>
    );
  };
}

const AuthenticatedHomeScreen = withAuthenticatedShell(HomeScreen);
const AuthenticatedOfficialVaccineInfoScreen = withAuthenticatedShell(
  OfficialVaccineInfoScreen,
);
const AuthenticatedAccountScreen = withAuthenticatedShell(AccountScreen);
const AuthenticatedResourcesScreen = withAuthenticatedShell(ResourcesScreen);
const AuthenticatedApprovedNarrativesScreen = withAuthenticatedShell(
  ApprovedNarrativesScreen,
);
const AuthenticatedAdminDashboardScreen =
  withAuthenticatedShell(AdminDashboardScreen);
const AuthenticatedNarrativeListScreen =
  withAuthenticatedShell(NarrativeListScreen);
const AuthenticatedReviewQueueScreen =
  withAuthenticatedShell(ReviewQueueScreen);
const AuthenticatedPrivateFactChecksScreen =
  withAuthenticatedShell(PrivateFactChecksScreen);
const AuthenticatedSettingsScreen = withAuthenticatedShell(SettingsScreen);
const PublicHomeScreen = withPublicShell(HomeScreen);
const PublicVaccineInfoScreen = withPublicShell(OfficialVaccineInfoScreen);
const PublicAccountScreen = withPublicShell(AccountScreen);
const PublicMoreScreen = withPublicShell(AccountScreen);
const PublicQuestionComposerScreen = withPublicShell(QuestionComposerScreen);
const PublicNarrativeComposerScreen = withPublicShell(NarrativeComposerScreen);

const ROUTE_TOAST_LABELS = {
  Home: "home",
  Settings: "accountSettings",
  GuestSettings: "accountSettings",
  Account: "profile",
  More: "profile",
  VaccineInfo: "officialVaccineInfo",
  Resources: "resources",
  NarrativeList: "myNarratives",
  NarrativeComposer: "newNarrative",
  NarrativeDetail: "narrativeDetails",
  NarrativeHistory: "narrativeHistory",
  ApprovedNarratives: "vaccineUpdates",
  ReviewQueue: "reviewQueue",
  ReviewDetail: "reviewDetails",
  ReviewHistory: "reviewHistory",
  Notifications: "notifications",
  NotificationInbox: "notifications",
  GuestNotifications: "notifications",
  HelpSupport: "helpSupportTitle",
  Policy: "privacyPolicy",
  Admin: "adminDashboard",
  AdminUsers: "adminUsers",
  AdminInvitations: "adminInvitations",
  AdminAudit: "adminAudit",
  AdminRoles: "adminRoles",
  AdminPermissions: "adminPermissions",
  AdminContent: "adminContent",
  Register: "register",
  Welcome: "welcomeBack",
};

const linking = {
  prefixes: ["VaxInfo://", "vaxinfo://", "exp://"],
  config: {
    screens: {
      Welcome: "",
      PasswordResetConfirm: "reset-password/:token",
      InvitationAccept: "invite/:token",
    },
  },
};

function getNavigationTheme(colors) {
  return {
    ...DarkTheme,
    dark: colors.background === "#111111",
    colors: {
      ...DarkTheme.colors,
      background: colors.background,
      card: colors.navigationBackground,
      text: colors.primaryText,
      border: colors.border,
      primary: colors.primaryAccent,
    },
  };
}

function LoadingScreen() {
  const { t } = useLanguage();
  const { isDark } = useTheme();
  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <FullScreenLoader label={t.loading} />
    </>
  );
}

import { useMotionDisabled } from "../components/Motion";

export function RootNavigator() {
  const reduced = useMotionDisabled();
  const {
    user,
    session,
    sessionExpired,
    biometricEnabled,
    lockGeneration,
    signedOut,
    setSignedOut,
    initializationError,
    retryInitialization,
    pendingAuthDestination,
    pendingEmailVerification,
    consumePendingAuthentication,
    ready,
  } = useAuth();
  const { colors, isDark } = useTheme();
  const { showToast } = useToast();
  const lastRouteRef = useRef(null);
  const lastIndexRef = useRef(null);

  const { language, t } = useLanguage();
  const copy = deviceCopy(language);

  const handleNavigationStateChange = useCallback(
    (state) => {
      const index = state?.index ?? 0;
      const name = state?.routes?.[index]?.name;
      if (!name) return;
      const previousRoute = lastRouteRef.current;
      const previousIndex = lastIndexRef.current;
      lastRouteRef.current = name;
      lastIndexRef.current = index;
      if (!previousRoute || previousRoute === name) return;

      const label = ROUTE_TOAST_LABELS[name] ? t[ROUTE_TOAST_LABELS[name]] : null;
      const message = label
        ? `${index < previousIndex ? t.toastBack : t.toastOpening} ${label}`
        : t.toastOpened;
      showToast(message, {
        tone: "info",
        priority: TOAST_PRIORITY.navigation,
        duration: 1500,
      });
    },
    [showToast, t],
  );

  useEffect(() => {
    if (!signedOut) return;
    showToast(
      signedOut === "passwordRequired"
        ? biometricCopy(language).fallback
        : signedOut === "all" ? copy.allDone : copy.done,
    );
    setSignedOut(null);
  }, [copy.allDone, copy.done, language, setSignedOut, showToast, signedOut]);
  const initialRouteName = sessionExpired
    ? "SessionExpired"
    : pendingEmailVerification
      ? "VerifyEmail"
      : session
        ? "Home"
        : biometricEnabled ? "Login" : "Welcome";

  useEffect(() => {
    if (session && pendingAuthDestination) consumePendingAuthentication();
  }, [consumePendingAuthentication, pendingAuthDestination, session]);

  if (!ready) return <LoadingScreen />;
  if (initializationError) {
    return <InitializationFailureScreen onRetry={retryInitialization} />;
  }

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <NavigationContainer
        key={lockGeneration}
        linking={linking}
        theme={getNavigationTheme(colors)}
        onStateChange={handleNavigationStateChange}
      >
        <Stack.Navigator
          initialRouteName={initialRouteName}
          key={
            sessionExpired
              ? "expired"
              : pendingEmailVerification
                ? "email-verification"
                : session
                  ? "authenticated"
                  : "guest"
          }
          screenOptions={{
            headerShown: false,
            navigationBarColor: colors.background,
            animation: reduced ? "none" : "fade",
            contentStyle: { backgroundColor: colors.background },
            gestureEnabled: true,
          }}
        >
          {sessionExpired ? (
            <Stack.Screen
              name="SessionExpired"
              component={SessionExpiredScreen}
            />
          ) : pendingEmailVerification ? (
            <Stack.Screen
              initialParams={{ email: pendingEmailVerification }}
              name="VerifyEmail"
              component={VerifyEmailScreen}
            />
          ) : session ? (
            <>
              <Stack.Screen name="Home" component={AuthenticatedHomeScreen} />
              {user?.role === "reviewer" && <Stack.Screen name="ReviewFaqs" component={FaqDesk}/>}
              {user?.role === "administrator" && <Stack.Screen name="ManageFaqs" component={FaqDesk}/>}
              {staffRole(user) && <Stack.Screen name="PrivateFactChecks" component={AuthenticatedPrivateFactChecksScreen} />}
              <Stack.Screen
                name="VaccineInfo"
                component={AuthenticatedOfficialVaccineInfoScreen}
              />
              <Stack.Screen
                name="VaccineArticleDetail"
                component={VaccineArticleDetailScreen}
                options={motionOptions}
                layout={motionLayout}
              />
              <Stack.Screen
                name="Resources"
                component={AuthenticatedResourcesScreen}
              />
              <Stack.Screen
                name="ApprovedNarratives"
                component={AuthenticatedApprovedNarrativesScreen}
              />
              <Stack.Screen
                name="Account"
                component={AuthenticatedAccountScreen}
              />
              <Stack.Screen
                name="EditPersonalDetails"
                component={EditPersonalDetailsScreen}
              />
              <Stack.Screen name="DeviceManagement" component={DeviceManagementScreen} />
              <Stack.Screen name="Ideas" component={IdeasScreen} />
              <Stack.Screen name="Settings" component={AuthenticatedSettingsScreen} />
              <Stack.Screen name="Policy" component={PolicyScreen} />
              <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
              <Stack.Screen
                name="Notifications"
                component={NotificationInboxScreen}
              />
              <Stack.Screen
                name="NotificationSettings"
                component={NotificationSettingsScreen}
              />
              <Stack.Screen
                name="Admin"
                component={AuthenticatedAdminDashboardScreen}
              />
              {user?.role === "administrator" && <Stack.Screen name="AdminAddUser" component={RegisterScreen} />}
              <Stack.Screen name="AdminUsers" component={AdminUsersScreen} />
              <Stack.Screen
                name="AdminUserDetail"
                component={AdminUserDetailScreen}
              />
              <Stack.Screen name="AdminInvite" component={AdminInviteScreen} />
              <Stack.Screen
                name="AdminNarrativeImport"
                component={AdminNarrativeImportScreen}
              />
              <Stack.Screen
                name="AdminInvitations"
                component={AdminInvitationsScreen}
              />
              <Stack.Screen
                name="AdminInvitationDetail"
                component={AdminInvitationDetailScreen}
              />
              <Stack.Screen name="AdminAudit" component={AdminAuditScreen} />
              <Stack.Screen name="AdminRoles" component={AdminRolesScreen} />
              <Stack.Screen
                name="AdminRoleDetail"
                component={AdminRoleDetailScreen}
              />
              <Stack.Screen
                name="AdminPermissions"
                component={AdminPermissionsScreen}
              />
              {mayReport(user,true) && <Stack.Screen name="ArticleReports" component={ArticleReportsScreen} />}
              <Stack.Screen
                name="AdminContent"
                component={AdminVaccineContentScreen}
              />
              <Stack.Screen
                name="AdminAccessDenied"
                component={AdminAccessDeniedScreen}
              />
              <Stack.Screen
                name="NarrativeList"
                component={AuthenticatedNarrativeListScreen}
              />
              <Stack.Screen
                name="NarrativeComposer"
                component={NarrativeComposerScreen}
              />
              <Stack.Screen
                name="NarrativeDetail"
                component={NarrativeDetailScreen}
              />
              <Stack.Screen
                name="NarrativeHistory"
                component={NarrativeHistoryScreen}
              />
              <Stack.Screen
                name="ReviewQueue"
                component={AuthenticatedReviewQueueScreen}
              />
              <Stack.Screen
                name="ReviewDetail"
                component={ReviewDetailScreen}
              />
              <Stack.Screen
                name="ReviewHistory"
                component={ReviewHistoryScreen}
              />
              <Stack.Screen
                name="QuestionList"
                component={QuestionListScreen}
              />
              <Stack.Screen
                name="QuestionComposer"
                component={QuestionComposerScreen}
                options={motionOptions}
                layout={motionLayout}
              />
              <Stack.Screen
                name="QuestionDetail"
                component={QuestionDetailScreen}
              />
              <Stack.Screen name="QuestionReviewQueue" component={QuestionReviewQueueScreen} />
              <Stack.Screen name="QuestionReviewDetail" component={QuestionReviewDetailScreen} />
              <Stack.Screen
                name="AnalysisInsights"
                component={AnalysisInsightsScreen}
              />
              <Stack.Screen
                name="AnalysisPrediction"
                component={AnalysisPredictionScreen}
              />
              <Stack.Screen
                name="AnalysisResults"
                component={AnalysisResultsScreen}
              />
              <Stack.Screen
                name="AnalysisExplanation"
                component={AnalysisExplanationScreen}
              />
              <Stack.Screen
                name="AnalysisGlobalExplanation"
                component={AnalysisGlobalExplanationScreen}
              />
              <Stack.Screen
                name="AnalysisAbout"
                component={AnalysisAboutScreen}
              />
            </>
          ) : (
            <>
              <Stack.Screen
                name="Welcome"
                component={WelcomeScreen}
                options={{ animation: reduced ? "none" : "fade" }}
              />
              <Stack.Screen name="AuthChoice" component={AuthChoiceScreen} />
              <Stack.Screen name="Home" component={PublicHomeScreen} />
              <Stack.Screen
                name="VaccineInfo"
                component={PublicVaccineInfoScreen}
              />
              <Stack.Screen
                name="VaccineArticleDetail"
                component={VaccineArticleDetailScreen}
                options={motionOptions}
                layout={motionLayout}
              />
              <Stack.Screen
                name="ApprovedNarratives"
                component={ApprovedNarrativesScreen}
              />
              <Stack.Screen
                name="QuestionComposer"
                component={PublicQuestionComposerScreen}
                options={motionOptions}
                layout={motionLayout}
              />
              <Stack.Screen
                name="QuestionDetail"
                component={QuestionDetailScreen}
              />
              <Stack.Screen
                name="NarrativeComposer"
                component={PublicNarrativeComposerScreen}
              />
              <Stack.Screen
                name="TrackNarrative"
                component={TrackNarrativeScreen}
              />
              <Stack.Screen name="GuestSettings" component={SettingsScreen} />
              <Stack.Screen name="GuestNotifications" component={GuestNotificationsScreen} />
              <Stack.Screen name="TrackGuestQuestion" component={GuestQuestionScreen} />
              <Stack.Screen name="More" component={PublicMoreScreen} />
              <Stack.Screen name="Account" component={PublicAccountScreen} />
              <Stack.Screen name="Policy" component={PolicyScreen} />
              <Stack.Screen name="HelpSupport" component={HelpSupportScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
              <Stack.Screen
                name="PasswordReset"
                component={PasswordResetScreen}
              />
            </>
          )}
          <Stack.Screen
            name="PasswordResetConfirm"
            component={PasswordResetConfirmScreen}
          />
          {!session && !pendingEmailVerification ? (
            <Stack.Screen name="VerifyEmail" component={VerifyEmailScreen} />
          ) : null}
          <Stack.Screen
            name="InvitationAccept"
            component={InvitationAcceptScreen}
          />
        </Stack.Navigator>
      </NavigationContainer>
    </>
  );
}
