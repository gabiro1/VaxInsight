# Mobile route inventory

63 named destinations plus initialization failure. Each row lists intended access, typical entry, purpose, selected source components in order of appearance, layout and accessibility review, and a change or remaining check. A check is not a reproduced defect. For screens with no named forward link, exit uses the stack, an auth-state change or a callback. Conditional stack registration and API authorization remain distinct.

Expert means reviewer. Member means community_member. CHW means community health worker. Admin means administrator. Shared screens use the theme provider. Insets, text scaling and native keyboard behavior still need Android QA.

### [Home](../src/screens/HomeScreen.js)

**Everyone** · Role landing or Home tab · Ask, share, resume work or inspect role summaries.

GuestHome → SafeAreaView → BrandMark → ScrollView → RefreshControl → InlineNotice → SettingsGroup → SettingsRow

Scrollable. Check icon labels and focus order and truncated text. Separate feeds caused false emptiness. Use the library query and preview its first result.

Direct outgoing links include Admin, NarrativeComposer, QuestionReviewQueue, QuestionComposer, ReviewQueue, ReviewDetail, NarrativeList, NarrativeDetail, VaccineInfo, VaccineArticleDetail.

### [Account](../src/screens/AccountScreen.js)

**Everyone** · Profile menu or Settings · Guest tracking or signed-in identity and security.

SafeAreaView → ScrollView → ScreenHeader → Reveal → PrimaryButton → TextButton → SettingsGroup → SettingsRow

Scrollable, keyboard avoidance. Check icon labels and focus order. Duplicate title and cropped email. Group actions, show role and status separately.

Direct outgoing links include GuestSettings, Login, Register, TrackNarrative, TrackGuestQuestion, GuestNotifications, HelpSupport, Settings, EditPersonalDetails, DeviceManagement.

### [More](../src/screens/AccountScreen.js)

**Guest** · Public stack alias · Same guest Profile.

SafeAreaView → ScrollView → ScreenHeader → Reveal → PrimaryButton → TextButton → SettingsGroup → SettingsRow

Scrollable, keyboard avoidance. Check icon labels and focus order. Bottom More opens the action menu directly. Keep this alias separate from that overlay.

Direct outgoing links include GuestSettings, Login, Register, TrackNarrative, TrackGuestQuestion, GuestNotifications, HelpSupport, Settings, EditPersonalDetails, DeviceManagement.

### [GuestSettings](../src/screens/SettingsScreen.js)

**Guest** · Profile gear · Change language, appearance, text size, alerts.

Modal → ScrollView → SafeAreaView → ScreenHeader → InlineNotice → SettingsGroup → SettingsRow → ChatPreferences

Scrollable. Check icon labels and focus order. New route. Keep deletion and signed-in notification settings inaccessible.

Direct outgoing links include Account, NotificationSettings, GuestNotifications, HelpSupport, Policy.

### [Settings](../src/screens/SettingsScreen.js)

**Signed in** · Tab or Profile gear · Preferences, account, support and deletion.

Modal → ScrollView → SafeAreaView → ScreenHeader → InlineNotice → SettingsGroup → SettingsRow → ChatPreferences

Scrollable. Check icon labels and focus order. Long pickers could extend beyond short screens. Use scrolling and a clear close target.

Direct outgoing links include Account, NotificationSettings, GuestNotifications, HelpSupport, Policy.

### [DeviceManagement](../src/screens/DeviceManagementScreen.js)

**Signed in** · Account security · Identify and revoke session families.

SafeAreaView → ScrollView → ScreenHeader → Skeleton → ErrorState → InlineNotice → EmptyState → DangerButton

Scrollable. Check icon labels and focus order. New screen. Distinguish current, unknown, empty, failed and loading states.

Exit through stack or the parent workflow.

### [EditPersonalDetails](../src/screens/EditPersonalDetailsScreen.js)

**Signed in** · Profile · Edit identity fields.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → InputField → PrimaryButton

Scrollable, keyboard avoidance. Verify inherited action labels. Preserve verification on email changes and show field errors before submission.

Exit through stack or the parent workflow.

### [GuestNotifications](../src/screens/GuestNotificationsScreen.js)

**Guest** · Guest menu or Profile · Email opt-in and verification.

SafeAreaView → ScrollView → ScreenHeader → Skeleton → InputField → InlineNotice → PrimaryButton → TextButton

Scrollable. Verify inherited action labels. Check expiry and error text with keyboard open.

Exit through stack or the parent workflow.

### [TrackGuestQuestion](../src/screens/GuestQuestionScreen.js)

**Guest** · Profile · Find a private question by code.

SafeAreaView → ScrollView → ScreenHeader → LanguageSelector → ChoiceChip → MultilineField → ConsentField → PrimaryButton

Scrollable. Verify inherited action labels. Keep receipt fields private and allow long replies to wrap.

Exit through stack or the parent workflow.

### [TrackNarrative](../src/screens/TrackNarrativeScreen.js)

**Guest** · Home, More or Profile · Check receipt and follow up.

TrackingScreen → FullScreenLoader → RevealScreen → ScrollView → ScreenHeader → InlineNotice → SecondaryButton → InputField

Scrollable. Verify inherited action labels. Keep the code accessible above the keyboard.

Direct outgoing links include TrackNarrative.

### [VaccineInfo](../src/screens/OfficialVaccineInfoScreen.js)

**Everyone** · Home or resources · Read knowledge entries or learning materials.

FullScreenLoader → RevealScreen → FlatList → RefreshControl → ScreenHeader → LanguageSelector → PrimaryButton → InlineNotice

Virtualized list. Check icon labels and focus order. Long title clipped and full list mounted. Wrap title and virtualize rows.

Direct outgoing links include AdminContent, VaccineArticleDetail.

### [VaccineArticleDetail](../src/screens/VaccineArticleDetailScreen.js)

**Everyone** · Preview or library · Read evidence and sources.

FullScreenLoader → RevealScreen → ErrorState → TextButton → SafeAreaView → ArticleScroll → ScreenHeader → LanguageSelector

Child-managed layout. Check icon labels and focus order. Knowledge needs topic and vaccine, published articles need an ID. Keep separate navigation payloads.

Exit through stack or the parent workflow.

### [Resources](../src/screens/ResourcesScreen.js)

**Signed in** · Resource links · Learning materials and reviewer guidance.

SafeAreaView → ScrollView → ScreenHeader → LanguageSelector → ErrorState → Skeleton → EmptyState

Scrollable. Check icon labels and focus order. Retain category and language filters through refresh.

Direct outgoing links include VaccineInfo, QuestionComposer, NarrativeComposer, ApprovedNarratives.

### [ApprovedNarratives](../src/screens/ApprovedNarrativesScreen.js)

**Everyone** · Resources or More · Read published experiences.

FullScreenLoader → RevealScreen → ScrollView → RefreshControl → ScreenHeader → LanguageSelector → ChoiceChip → ErrorState

Scrollable. Verify inherited action labels. Keep empty publication state distinct from failed loading.

Exit through stack or the parent workflow.

### [HelpSupport](../src/screens/HelpSupportScreen.js)

**Everyone** · Profile or More · Find support and FAQs.

SafeAreaView → ScrollView → ScreenHeader → InlineNotice → PrimaryButton → FaqPanel → FaqItem

Scrollable. Check icon labels and focus order. Check link names and expansion at large text.

Direct outgoing links include Policy.

### [Policy](../src/screens/PolicyScreen.js)

**Everyone** · Settings or consent · Read selected policy section.

SafeAreaView → ScrollView → ScreenHeader → TextButton

Scrollable. Check icon labels and focus order. Long copy must scroll to the final paragraph.

Direct outgoing links include Policy.

### [Notifications](../src/screens/NotificationInboxScreen.js)

**Signed in** · Home bell · Inspect inbox.

FullScreenLoader → RevealScreen → ScrollView → ScreenHeader → ErrorState → Modal

Scrollable. Check icon labels and focus order. Ensure background taps dismiss modal and unread state is announced.

Exit through stack or the parent workflow.

### [NotificationSettings](../src/screens/NotificationSettingsScreen.js)

**Signed in** · Settings · Manage push registration and frequency.

Delegated screen

Child-managed layout. Verify inherited action labels. Check native denial and disabled registration. Implementation lives in NotificationsScreen.

Exit through stack or the parent workflow.

### [Admin](../src/screens/AdminDashboardScreen.js)

**Admin** · Initial route or Home · Inspect counts and open management groups.

SettingsGroup → SettingsRow → AdminAccessDenied → FullScreenLoader → RevealScreen → ScrollView → RefreshControl → AdminHeader

Scrollable. Verify inherited action labels. Cramped metrics and abbreviated title. Use label/value rows, retry and missing-value dashes.

Direct outgoing links include AdminUsers, AdminAddUser, AdminInvitations, AdminContent, ManageFaqs, ArticleReports, AdminNarrativeImport, AdminRoles, AdminPermissions, AdminAudit.

### [AdminAccessDenied](../src/screens/AdminAccessDeniedScreen.js)

**Restricted** · Denied admin entry · Explain denial and return.

AdminAccessDenied

Child-managed layout. Verify inherited action labels. Never show privileged details during rejection.

Exit through stack or the parent workflow.

### [AdminUsers](../src/screens/AdminUsersScreen.js)

**Admin** · People · Filter and page users.

AdminAccessDenied → SafeAreaView → ScrollView → RefreshControl → AdminHeader → InputField → Disclosure → ChoiceChip

Scrollable. Check icon labels and focus order and truncated text. Stress-test long addresses, role filters and keyboard dismissal.

Direct outgoing links include AdminUserDetail.

### [AdminUserDetail](../src/screens/AdminUserDetailScreen.js)

**Admin** · Users · Inspect role and status changes.

Disclosure → AdminAccessDenied → InvalidRouteState → FullScreenLoader → RevealScreen → AdminHeader → ErrorState → ScrollView

Scrollable. Verify inherited action labels and truncated text. Keep status distinct from role and preserve last-admin safeguards.

Exit through stack or the parent workflow.

### [AdminAddUser](../src/screens/RegisterScreen.js)

**Admin** · People · Create account through registration form.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → InputField → PasswordField

Scrollable, keyboard avoidance. Verify inherited action labels. Preserve staff validation and return to management.

Direct outgoing links include AdminUserDetail, VerifyEmail, Login.

### [AdminInvite](../src/screens/AdminInviteScreen.js)

**Admin** · People or More · Send staff invitation.

AdminAccessDenied → SafeAreaView → KeyboardAvoidingView → ScrollView → AdminHeader → InlineNotice → AdminCard → InputField

Scrollable, keyboard avoidance. Verify inherited action labels. Prevent duplicate submission and announce delivery errors.

Direct outgoing links include AdminInvitations.

### [AdminInvitations](../src/screens/AdminInvitationsScreen.js)

**Admin** · People · Browse invitation states.

AdminAccessDenied → SafeAreaView → ScrollView → RefreshControl → AdminHeader → PrimaryButton → InlineNotice → InputField

Scrollable. Check icon labels and focus order and truncated text. Check pagination after status changes.

Direct outgoing links include AdminInvite, AdminInvitationDetail.

### [AdminInvitationDetail](../src/screens/AdminInvitationDetailScreen.js)

**Admin** · Invitations · Inspect invitation and allowed actions.

AdminAccessDenied → InvalidRouteState → FullScreenLoader → RevealScreen → AdminHeader → ErrorState → ScrollView → InlineNotice

Scrollable. Verify inherited action labels and truncated text. Separate expired state from network error.

Direct outgoing links include AdminInvitations.

### [AdminNarrativeImport](../src/screens/AdminNarrativeImportScreen.js)

**Admin** · Content · Import a narrative file.

AdminAccessDenied → SafeAreaView → ScrollView → AdminHeader → InlineNotice → AdminCard → SecondaryButton → PrimaryButton

Scrollable. Verify inherited action labels. Test picker cancellation and long filenames on device.

Exit through stack or the parent workflow.

### [AdminRoles](../src/screens/AdminRolesScreen.js)

**Admin** · Access · Inspect roles.

AdminAccessDenied → FullScreenLoader → RevealScreen → ScrollView → AdminHeader → ErrorState → EmptyState

Scrollable. Check icon labels and focus order. Wrap long role names and preserve nested navigation.

Direct outgoing links include AdminRoleDetail, AdminPermissions.

### [AdminRoleDetail](../src/screens/AdminRoleDetailScreen.js)

**Admin** · Roles · Read permission membership.

AdminAccessDenied → InvalidRouteState → FullScreenLoader → RevealScreen → ScrollView → AdminHeader → ErrorState → EmptyState

Scrollable. Verify inherited action labels. Keep permission labels readable without relying on color.

Exit through stack or the parent workflow.

### [AdminPermissions](../src/screens/AdminPermissionsScreen.js)

**Admin** · Access · Inspect permission list.

AdminAccessDenied → FullScreenLoader → RevealScreen → ScrollView → AdminHeader → ErrorState → EmptyState → PermissionGroup

Scrollable. Verify inherited action labels. Check long identifiers and empty filters.

Exit through stack or the parent workflow.

### [AdminAudit](../src/screens/AdminAuditScreen.js)

**Admin** · Access · Inspect event log.

AdminAccessDenied → SafeAreaView → ScrollView → RefreshControl → AdminHeader → InputField → ChoiceChip → Skeleton

Scrollable. Verify inherited action labels. Keep timestamp and outcome visible at large scale.

Exit through stack or the parent workflow.

### [AdminContent](../src/screens/AdminVaccineContentScreen.js)

**Admin or expert** · Content or library · Edit vaccine content.

AdminAccessDenied → SafeAreaView → KeyboardAvoidingView → ScrollView → AdminHeader → InlineNotice → AdminCard → SecondaryButton

Scrollable, keyboard avoidance. Verify inherited action labels. Keep source attribution, versioning and publication validation.

Exit through stack or the parent workflow.

### [ArticleReports](../src/screens/ArticleReportScreens.js)

**Authorized admin** · Content · Moderate flagged articles.

SecondaryButton → ChoiceChip → MultilineField → SafeAreaView → ScrollView → ScreenHeader → LanguageSelector → Skeleton

Scrollable. Verify inherited action labels. Preserve version conflicts and decision confirmation.

Direct outgoing links include VaccineArticleDetail.

### [ManageFaqs](../src/screens/FaqScreens.js)

**Admin** · Content · Maintain FAQ entries.

ChoiceChip → Entries → SecondaryButton → InlineNotice → InputField → MultilineField → Skeleton → FactCheckSources

Scrollable. Verify inherited action labels. Keep locale and draft state clear.

Exit through stack or the parent workflow.

### [ReviewFaqs](../src/screens/FaqScreens.js)

**Expert** · Review queue · Review FAQ entries.

ChoiceChip → Entries → SecondaryButton → InlineNotice → InputField → MultilineField → Skeleton → FactCheckSources

Scrollable. Verify inherited action labels. Keep review actions separate from admin editing.

Exit through stack or the parent workflow.

### [PrivateFactChecks](../src/screens/PrivateFactChecksScreen.js)

**CHW or expert** · CHW landing or review links · Read narrative responses and assigned work.

Workspace → SecondaryButton → SafeAreaView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → Skeleton

Scrollable. Verify inherited action labels. Avoid an inactive back arrow on initial entry. Use explicit empty copy.

Exit through stack or the parent workflow.

### [ReviewQueue](../src/screens/ReviewQueueScreen.js)

**Expert** · Initial route or tab · Review community narratives.

FullScreenLoader → RevealScreen → ErrorState → ScrollView → RefreshControl → ScreenHeader → LanguageSelector → SettingsGroup

Scrollable. Verify inherited action labels. Header clipped at 320 px. Wrap title, preserve filters and offer refresh recovery.

Direct outgoing links include ReviewFaqs, PrivateFactChecks, ReviewDetail.

### [ReviewDetail](../src/screens/ReviewDetailScreen.js)

**Authorized reviewer** · Queue · Inspect and submit review.

FullScreenLoader → RevealScreen → ErrorState → TextButton → ScrollView → ScreenHeader → LanguageSelector → StatusPill

Scrollable. Check icon labels and focus order. Retain ownership and active assignment checks before follow-up.

Direct outgoing links include ReviewHistory.

### [ReviewHistory](../src/screens/ReviewHistoryScreen.js)

**Authorized reviewer** · Review detail · Inspect review timeline.

InvalidRouteState → FullScreenLoader → RevealScreen → ScrollView → RefreshControl → ScreenHeader → LanguageSelector → ErrorState

Scrollable. Check icon labels and focus order. Keep dates and links readable across pages.

Exit through stack or the parent workflow.

### [QuestionReviewQueue](../src/screens/QuestionReviewQueueScreen.js)

**Expert** · Home or More · Browse answers needing review.

RevealScreen → ErrorState → FullScreenLoader → FlatList → RefreshControl → ScreenHeader → LanguageSelector → InlineNotice

Virtualized list. Check icon labels and focus order and truncated text. Retain virtualized loading and independent error display.

Direct outgoing links include QuestionReviewDetail.

### [QuestionReviewDetail](../src/screens/QuestionReviewDetailScreen.js)

**Expert** · Question queue · Inspect answer and record review.

InvalidRouteState → FullScreenLoader → RevealScreen → ErrorState → TextButton → KeyboardAvoidingView → ScrollView → ScreenHeader

Scrollable, keyboard avoidance. Verify inherited action labels. Check long evidence and decision controls with keyboard.

Direct outgoing links include QuestionReviewQueue.

### [NarrativeList](../src/screens/NarrativeListScreen.js)

**Member, CHW or admin** · Tab or work links · Find owned narratives.

RevealScreen → ErrorState → FullScreenLoader → ScrollView → RefreshControl → ScreenHeader → LanguageSelector → PrimaryButton

Scrollable. Check icon labels and focus order and truncated text. Check filter and pagination continuity when returning.

Direct outgoing links include ReviewQueue, NarrativeComposer, AdminNarrativeImport, NarrativeDetail.

### [NarrativeComposer](../src/screens/NarrativeComposerScreen.js)

**Guest, member, CHW or admin** · Home or More · Submit narrative and receive receipt.

FullScreenLoader → RevealScreen → ScrollView → ScreenHeader → LanguageSelector → Animated.View → ReceiptBurst → SecondaryButton

Scrollable, keyboard avoidance. Verify inherited action labels. Make receipt and copy feedback reachable after submission.

Direct outgoing links include NarrativeDetail, Home, TrackNarrative, AdminNarrativeImport.

### [NarrativeDetail](../src/screens/NarrativeDetailScreen.js)

**Authorized owner or staff** · Narrative list · Read or update a narrative.

FullScreenLoader → RevealScreen → ErrorState → TextButton → ScrollView → ScreenHeader → LanguageSelector → StatusPill

Scrollable. Verify inherited action labels. Retain lifecycle checks and keep revisions accessible.

Direct outgoing links include NarrativeComposer, NarrativeHistory.

### [NarrativeHistory](../src/screens/NarrativeHistoryScreen.js)

**Authorized owner or staff** · Narrative detail · Read revisions.

InvalidRouteState → FullScreenLoader → RevealScreen → ScrollView → RefreshControl → ScreenHeader → LanguageSelector → ErrorState

Scrollable. Verify inherited action labels. Check long differences and paging.

Exit through stack or the parent workflow.

### [QuestionList](../src/screens/QuestionListScreen.js)

**Member, CHW or expert** · Profile menu or More · Browse personal questions.

FullScreenLoader → RevealScreen → FlatList → RefreshControl → ScreenHeader → LanguageSelector → PrimaryButton → InlineNotice

Virtualized list. Check icon labels and focus order and truncated text. Keep ownership checks and long text previews.

Direct outgoing links include QuestionComposer, QuestionDetail.

### [QuestionComposer](../src/screens/QuestionComposerScreen.js)

**Guest, member, CHW or expert** · Ask or More · Compose a question with consent.

Reveal → AssistantSections → ThinkingIcon → Skeleton → SafeAreaView → KeyboardAvoidingView → Animated.View → ScreenHeader

Scrollable, keyboard avoidance. Check icon labels and focus order. Preserve guest privacy, keyboard focus and send feedback.

Direct outgoing links include Settings, Account.

### [QuestionDetail](../src/screens/QuestionDetailScreen.js)

**Guest or authorized owner** · Question result or history · Read answer and follow-ups.

FullScreenLoader → RevealScreen → ErrorState → TextButton → ScrollView → ScreenHeader → LanguageSelector → StatusPill

Scrollable. Verify inherited action labels. Keep public and private detail requests separate.

Direct outgoing links include Settings.

### [AnalysisInsights](../src/screens/AnalysisInsightsScreen.js)

**CHW or expert** · Analysis links · Inspect dataset and model metrics.

RevealScreen → ScrollView → AnalysisHeader → ErrorState → FullScreenLoader → RefreshControl → InlineNotice → TextButton

Scrollable. Verify inherited action labels and truncated text. Avoid missing values displayed as zero. Retry failed refresh.

Direct outgoing links include AnalysisPrediction, AnalysisGlobalExplanation, AnalysisAbout.

### [AnalysisPrediction](../src/screens/AnalysisPredictionScreen.js)

**CHW or expert** · Insights · Submit text for prediction.

SafeAreaView → KeyboardAvoidingView → ScrollView → AnalysisHeader → InlineNotice → MultilineField → PrimaryButton

Scrollable, keyboard avoidance. Verify inherited action labels. Preserve validation and loading lock.

Direct outgoing links include AnalysisResults.

### [AnalysisResults](../src/screens/AnalysisResultsScreen.js)

**CHW or expert** · Prediction · Compare scores and share report.

SafeAreaView → ScrollView → AnalysisHeader → ErrorState → ScoreBar → InlineNotice → PrimaryButton → SecondaryButton

Scrollable. Check icon labels and focus order. Check small scores and long labels.

Direct outgoing links include AnalysisPrediction, AnalysisExplanation, AnalysisGlobalExplanation.

### [AnalysisExplanation](../src/screens/AnalysisExplanationScreen.js)

**CHW or expert** · Results · Inspect feature contributions.

RevealScreen → ScrollView → AnalysisHeader → ErrorState → FullScreenLoader → InlineNotice → ScoreBar → Stat

Scrollable. Verify inherited action labels. Preserve direction labels independent of color.

Exit through stack or the parent workflow.

### [AnalysisGlobalExplanation](../src/screens/AnalysisGlobalExplanationScreen.js)

**CHW or expert** · Analysis links · Inspect global contributions.

RevealScreen → ScrollView → AnalysisHeader → ErrorState → FullScreenLoader → InlineNotice → Metric → ContributionRow

Scrollable. Verify inherited action labels. Check long feature names and scroll.

Exit through stack or the parent workflow.

### [AnalysisAbout](../src/screens/AnalysisAboutScreen.js)

**CHW or expert** · Analysis links · Read model limitations.

RevealScreen → ScrollView → AnalysisHeader → ErrorState → FullScreenLoader → InfoRow → AnalysisActionCard → LimitationsCard

Scrollable. Verify inherited action labels. Maintain readable line lengths.

Direct outgoing links include AnalysisPrediction.

### [Welcome](../src/screens/WelcomeScreen.js)

**Guest** · Launch · Enter public Home.

StatusBar → CinematicHero → SlideToContinue → TextButton → BrandMark → LanguageSelector

Child-managed layout. Verify inherited action labels. Keep tap alternative to sliding and respect safe area.

Direct outgoing links include Home.

### [AuthChoice](../src/screens/AuthChoiceScreen.js)

**Guest** · Auth links · Choose registration or login.

SafeAreaView → ScrollView → ScreenHeader → LanguageSelector → AuthPathCard → TextButton

Scrollable. Check icon labels and focus order. Keep Back and both account paths available.

Direct outgoing links include Register, Login.

### [Login](../src/screens/LoginScreen.js)

**Guest** · Guest menu or Profile · Authenticate.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → TextButton → InputField

Scrollable, keyboard avoidance. Verify inherited action labels. Keep visibility toggle and inline errors accessible.

Direct outgoing links include VerifyEmail, PasswordReset, Register.

### [Register](../src/screens/RegisterScreen.js)

**Guest** · Account creation · Register community account.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → InputField → PasswordField

Scrollable, keyboard avoidance. Verify inherited action labels. Check field errors, terms and verification transition.

Direct outgoing links include AdminUserDetail, VerifyEmail, Login.

### [PasswordReset](../src/screens/PasswordResetScreen.js)

**Guest** · Login · Request password recovery.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → InputField → PrimaryButton

Scrollable, keyboard avoidance. Verify inherited action labels. Avoid disclosing account existence.

Direct outgoing links include Login.

### [PasswordResetConfirm](../src/screens/PasswordResetConfirmScreen.js)

**Reset link** · Deep link · Choose new password.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → PrimaryButton → InputField

Scrollable, keyboard avoidance. Verify inherited action labels. Keep expired-token recovery separate from field validation.

Direct outgoing links include Login.

### [VerifyEmail](../src/screens/VerifyEmailScreen.js)

**Pending verification** · Registration or email change · Enter and resend code.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → ErrorState → InlineNotice → InputField

Scrollable, keyboard avoidance. Verify inherited action labels. Test invalid code and retry without losing address.

Direct outgoing links include Login.

### [InvitationAccept](../src/screens/InvitationAcceptScreen.js)

**Invitee** · Deep link · Accept staff invitation.

SafeAreaView → KeyboardAvoidingView → ScrollView → ScreenHeader → LanguageSelector → InlineNotice → PasswordField → PrimaryButton

Scrollable, keyboard avoidance. Verify inherited action labels. Keep invitation state and password validation distinct.

Exit through stack or the parent workflow.

### [SessionExpired](../src/screens/SessionExpiredScreen.js)

**Expired authentication** · Auth state · Reauthenticate.

SafeAreaView → PrimaryButton

Child-managed layout. Verify inherited action labels. Preserve cleanup before returning to guest routes.

Exit through stack or the parent workflow.

### [InitializationFailure](../src/screens/InitializationFailureScreen.js)

**Startup error** · Root startup · Retry initialization.

SafeAreaView → ScrollView → ErrorState

Scrollable. Verify inherited action labels. Provide accessible recovery outside the stack.

Exit through stack or the parent workflow.

## Other screen modules

AnswerReview and AssistantSections are embedded in question workflows. HumanQuestionScreens exports AskHumanScreen and HumanQueueScreen without corresponding stack registrations. NotificationSettingsScreen re-exports NotificationsScreen. The RootNavigator loading gate, ProfileMenu, GuestProfileMenu, notification overlay, confirmation dialogs and More are transient views. No new human-question route or staff privilege was introduced.