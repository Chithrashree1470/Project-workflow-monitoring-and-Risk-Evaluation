function display(value, fallback = "—") {
    return value === null || value === undefined || value === "" ? fallback : value;
}

function formatMoney(value) {
    if (value === null || value === undefined || value === "") return "—";
    const amount = Number(value);
    return Number.isFinite(amount)
        ? `$${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`
        : "—";
}

export default function ProjectOverview({ project = {}, details = {}, dynamicRisk = null, teamSize = 0 }) {
    // Complexity is calculated by the existing backend algorithm. The
    // form's manual Complexity_Score field was not used by that algorithm,
    // so display the calculated value only once here.
    const complexity = project.complexity_score ?? details.complexity_score;
    const budget = project.project_budget ?? project.project_budget_usd ?? details.project_budget ?? details.project_budget_usd;
    const stakeholderCount = details.clients?.length ?? project.stakeholder_count ?? details.stakeholder_count ?? 0;
    const progressLabel = project.project_progress ?? details.project_progress ?? "Not Started";
    const completionPercentage = Number(project.completion_percentage ?? details.completion_percentage ?? 0);

    const stats = [
        ["Team Size", teamSize],
        ["Stakeholders", stakeholderCount],
        ["Timeline", `${display(project.timeline_months ?? details.timeline_months)} months`],
        ["Complexity", `${display(complexity)}/10`],
        ["Total Tasks", project.total_tasks ?? details.total_tasks ?? 0],
        ["Completed", project.completed_tasks ?? details.completed_tasks ?? 0],
        ["Progress", `${progressLabel} (${completionPercentage.toFixed(1)}%)`],
        ["Estimated Effort", `${display(project.estimated_effort_hours ?? details.estimated_effort_hours)} hrs`],
        ["Actual Effort", `${display(project.actual_effort_hours ?? details.actual_effort_hours)} hrs`]
    ];

    const currentRisk = dynamicRisk?.risk_level ?? project.current_risk ?? project.predicted_risk ?? "Not calculated";

    return (
        <section className="project-section">
            <h2>Project Summary</h2>
            <div className="project-stats-grid">
                {stats.map(([label, value]) => (
                    <div className="project-stat" key={label}>
                        <span>{label}</span>
                        <strong>{display(value)}</strong>
                    </div>
                ))}
            </div>
            <div className="project-summary-details">
                <div><span>Project Budget</span><strong>{formatMoney(budget)}</strong></div>
                <div><span>Current Risk</span><strong>{currentRisk}</strong></div>
            </div>
        </section>
    );
}
