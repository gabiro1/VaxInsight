export function WorkflowJourney({ eyebrow = "Response path", title, steps }) {
  return (
    <section className="workflowJourney" aria-label={title}>
      <div className="workflowJourneyHeader">
        <div>
          <p className="sectionLabel">{eyebrow}</p>
          <h2>{title}</h2>
        </div>
      </div>
      <div className="workflowJourneyList">
        {steps.map((step, index) => (
          <div className={`workflowJourneyStep ${step.state || "pending"}`} key={step.label}>
            <span className="workflowJourneyMarker" aria-hidden="true">
              {step.state === "complete" ? "✓" : index + 1}
            </span>
            <div className="workflowJourneyCopy">
              <strong>{step.label}</strong>
              <p>{step.detail}</p>
            </div>
            <span className={`pill ${step.state === "complete" ? "success" : step.state === "current" ? "warning" : ""}`}>
              {step.state === "complete" ? "Complete" : step.state === "current" ? "Current" : "Next"}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}
