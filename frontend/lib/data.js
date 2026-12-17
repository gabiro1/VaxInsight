export const publicLinks = [
  { href: "/", label: "Home" },
  { href: "/why", label: "Why VaxInfo" },
  { href: "/how-it-works", label: "How it works" },
  { href: "/vaccine-info", label: "Vaccine updates" },
  { href: "/resources", label: "Resources" },
];

export const appLinks = [
  { href: "/workspace", label: "Home", icon: "home", category: "Overview" },
  { href: "/narratives", label: "My narratives", icon: "narratives", category: "Conversations" },
  { href: "/questions", label: "Questions", icon: "questions", category: "Conversations" },
  { href: "/resources", label: "Resources", icon: "resources", category: "Insights & resources" },
  { href: "/analysis", label: "Analysis", icon: "analysis", category: "Insights & resources" },
  { href: "/settings", label: "Account settings", icon: "settings", category: "Account" },
];

export const reviewerLinks = [
  { href: "/workspace", label: "Home", icon: "home", category: "Overview" },
  { href: "/assignments", label: "Assignments", icon: "assignments", category: "Review queue" },
  { href: "/question-review", label: "Question review", icon: "questionReview", category: "Review queue" },
  { href: "/resources", label: "Resources", icon: "resources", category: "Insights & resources" },
  { href: "/analysis", label: "Analysis", icon: "analysis", category: "Insights & resources" },
  { href: "/settings", label: "Account settings", icon: "settings", category: "Account" },
];

export const adminLinks = [
  { href: "/workspace", label: "Home", icon: "home", category: "Overview" },
  { href: "/admin", label: "Administration", icon: "admin", category: "Platform" },
  { href: "/resources", label: "Resources", icon: "resources", category: "Insights & resources" },
  { href: "/settings", label: "Account settings", icon: "settings", category: "Account" },
];

export const roles = [
  {
    name: "Community members",
    description:
      "Keep questions and experiences in one respectful place, then return to trusted resources.",
    icon: "users",
    link: "/auth",
  },
  {
    name: "Community health workers",
    description:
      "Capture the words that matter in the field and keep the next conversation grounded in context.",
    icon: "heart",
    link: "/register",
    featured: true,
  },
  {
    name: "Health experts",
    description:
      "Review only assigned narratives, record evidence, and write a clear public message when approved.",
    icon: "shield",
    link: "/auth",
  },
];

export const faqItems = [
  {
    question: "Is VaxInfo a medical diagnostic tool?",
    answer:
      "No. VaxInfo is a research and decision support system for vaccine related narratives. It does not replace qualified health professionals or provide a diagnosis.",
  },
  {
    question: "Who can see a submitted narrative?",
    answer:
      "Owners can see their own records. Health experts can see narratives assigned to them. Internal notes and evidence stay within the review workspace.",
  },
  {
    question: "What does the analysis workspace show?",
    answer:
      "It shows model linked associations and feature contributions for an authorized research workflow. Results should not be read as causation, certainty, or medical truth.",
  },
  {
    question: "Can I browse information without an account?",
    answer:
      "Yes. Public vaccine information, approved narratives, and the resources library can be browsed without signing in.",
  },
];

export const roleCopy = {
  community: {
    name: "Your account",
    role: "Community member",
    heading: "Your VaxInfo space",
    description:
      "Keep your questions, narratives, and trusted resources close at hand.",
  },
  chw: {
    name: "Your account",
    role: "Community health worker",
    heading: "Listen. Understand. Share.",
    description:
      "Turn real community conversations into clearer, more responsible follow up.",
  },
  reviewer: {
    name: "Your account",
    role: "Health expert",
    heading: "Every narrative deserves a closer look.",
    description:
      "Review assigned narratives with context, evidence, and human oversight.",
  },
  administrator: {
    name: "Administrator account",
    role: "Administrator",
    heading: "Keep the platform accountable.",
    description:
      "Oversee accounts, invitations, content, assignments, and audit activity.",
  },
};
