import { useEffect, useMemo, useState } from "react";
import {
    getEmployee,
    getClient,
    getCapableEmployees
} from "../../services/projectService";

const INITIAL_PROJECT = {
    Project_Name: "",
    Project_Type: "",
    Project_Budget_USD: "",
    Start_Date: "",
    End_Date: "",
    Complexity_Score: "5",
    Project_Manager_Experience: ""
};

const TECHNOLOGIES = [
    "Python", "Java", "JavaScript", "React", "Node.js", "Flask",
    "Spring Boot", "SQL", "PostgreSQL", "MongoDB", "REST API",
    "Docker", "AWS", "Machine Learning"
];

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

function uniqueById(items, key) {
    const seen = new Set();
    return items.filter((item) => {
        const id = String(item?.[key] || "").trim();
        if (!id || seen.has(id.toLowerCase())) return false;
        seen.add(id.toLowerCase());
        return true;
    });
}

export default function ProjectFormModal({ isOpen, onClose, onCreated }) {
    const [project, setProject] = useState(INITIAL_PROJECT);
    const [technologies, setTechnologies] = useState([]);
    const [customTechnology, setCustomTechnology] = useState("");
    const [employeeId, setEmployeeId] = useState("");
    const [clientId, setClientId] = useState("");
    const [selectedEmployees, setSelectedEmployees] = useState([]);
    const [selectedClients, setSelectedClients] = useState([]);
    const [recommendedEmployees, setRecommendedEmployees] = useState([]);
    const [recommendationLoading, setRecommendationLoading] = useState(false);
    const [lookupError, setLookupError] = useState("");
    const [submitting, setSubmitting] = useState(false);

    useEffect(() => {
        if (!isOpen) return;
        const type = project.Project_Type.trim();
        if (!type) {
            setRecommendedEmployees([]);
            return;
        }
        let cancelled = false;
        setRecommendationLoading(true);
        getCapableEmployees(type, technologies)
            .then((result) => {
                if (!cancelled) {
    setRecommendedEmployees(
        (result.employees || []).filter(
            employee => employee.recommended === true
        )
    );
}
            })
            .catch((error) => {
                if (!cancelled) {
                    setRecommendedEmployees([]);
                    setLookupError(error.message || "Unable to load employee suggestions.");
                }
            })
            .finally(() => {
                if (!cancelled) setRecommendationLoading(false);
            });
        return () => { cancelled = true; };
    }, [isOpen, project.Project_Type, technologies]);

    useEffect(() => {
        if (!isOpen) return;
        function handleEscape(event) {
            if (event.key === "Escape" && !submitting) onClose();
        }
        window.addEventListener("keydown", handleEscape);
        return () => window.removeEventListener("keydown", handleEscape);
    }, [isOpen, onClose, submitting]);

    const selectedEmployeeIds = useMemo(
        () => new Set(selectedEmployees.map((item) => String(item.employee_id))),
        [selectedEmployees]
    );

    if (!isOpen) return null;

    function updateField(event) {
        const { name, value } = event.target;
        setProject((previous) => ({ ...previous, [name]: value }));
    }

    function toggleTechnology(technology) {
        setTechnologies((previous) => previous.includes(technology)
            ? previous.filter((item) => item !== technology)
            : [...previous, technology]);
    }

    function addTechnology() {
        const value = customTechnology.trim();
        if (!value) return;
        setTechnologies((previous) => previous.some((item) => item.toLowerCase() === value.toLowerCase())
            ? previous : [...previous, value]);
        setCustomTechnology("");
    }

    function addEmployee(employee) {
        setSelectedEmployees((previous) => uniqueById([...previous, employee], "employee_id"));
        setLookupError("");
    }

    function removeEmployee(id) {
        setSelectedEmployees((previous) => previous.filter((item) => String(item.employee_id) !== String(id)));
    }

    async function lookupEmployee() {
        setLookupError("");
        try {
            const data = await getEmployee(employeeId.trim());
            if (data.success === false || !data.employee) throw new Error(data.message || data.error || "Employee not found.");
            addEmployee(data.employee);
            setEmployeeId("");
        } catch (error) {
            setLookupError(error.message);
        }
    }

    async function lookupClient() {
        setLookupError("");
        try {
            const data = await getClient(clientId.trim());
            if (data.success === false || !data.client) throw new Error(data.message || data.error || "Client not found.");
            setSelectedClients((previous) => uniqueById([...previous, data.client], "client_id"));
            setClientId("");
        } catch (error) {
            setLookupError(error.message);
        }
    }

    function removeClient(id) {
        setSelectedClients((previous) => previous.filter((item) => String(item.client_id) !== String(id)));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setLookupError("");
        if (project.Start_Date && project.End_Date && project.End_Date < project.Start_Date) {
            setLookupError("End date cannot be before start date.");
            return;
        }

        const form = event.currentTarget;
        const formData = new FormData(form);
        try {
            setSubmitting(true);
            const response = await fetch(`${API_BASE_URL}/predict`, {
                method: "POST",
                body: formData,
                credentials: "include"
            });
            if (!response.ok) {
                const message = await response.text();
                throw new Error(message || `Project creation failed (${response.status}).`);
            }
            onClose();
            await onCreated?.();
        } catch (error) {
            setLookupError(error.message || "Unable to create project.");
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="project-modal__overlay" onMouseDown={(event) => {
            if (event.target === event.currentTarget && !submitting) onClose();
        }}>
            <div className="project-modal" role="dialog" aria-modal="true" aria-labelledby="project-modal-title">
                <div className="project-modal__header">
                    <div>
                        <h2 id="project-modal-title">Create New Project</h2>
                        <p>Enter project details for the initial risk assessment.</p>
                    </div>
                    <button type="button" className="project-modal__close" onClick={onClose} disabled={submitting} aria-label="Close project form">×</button>
                </div>

                <form onSubmit={handleSubmit} className="project-modal__form">
                    <h3>Project Information</h3>
                    <div className="project-modal__grid">
                        <label>Project Name<input name="Project_Name" value={project.Project_Name} onChange={updateField} required /></label>
                        <label>Project Type
                            <select name="Project_Type" value={project.Project_Type} onChange={updateField} required>
                                <option value="">Select type</option>
                                <option value="Web Development">Web Development</option>
                                <option value="Mobile Application">Mobile Application</option>
                                <option value="Machine Learning">Machine Learning</option>
                                <option value="Data Science">Data Science</option>
                                <option value="Cloud Computing">Cloud Computing</option>
                                <option value="Other">Other</option>
                            </select>
                        </label>
                        <label>Project Budget (USD)<input type="number" name="Project_Budget_USD" min="0" step="0.01" value={project.Project_Budget_USD} onChange={updateField} required /></label>
                        <div className="project-modal__complexity-note"><strong>Complexity Score</strong><span>Calculated automatically by the existing project complexity model after project details, team and task information are processed.</span></div>
                        <label>Start Date<input type="date" name="Start_Date" value={project.Start_Date} onChange={updateField} required /></label>
                        <label>End Date<input type="date" name="End_Date" value={project.End_Date} onChange={updateField} required /></label>
                    </div>

                    <h3>Required Technologies</h3>
                    <div className="project-modal__technologies">
                        {TECHNOLOGIES.map((technology) => <label key={technology}>
                            <input type="checkbox" name="Required_Technology" value={technology} checked={technologies.includes(technology)} onChange={() => toggleTechnology(technology)} />{technology}
                        </label>)}
                    </div>
                    <div className="project-modal__lookup">
                        <input placeholder="Add another technology" value={customTechnology} onChange={(event) => setCustomTechnology(event.target.value)} />
                        <button type="button" onClick={addTechnology}>Add</button>
                    </div>
                    {technologies.filter((item) => !TECHNOLOGIES.includes(item)).map((item) => <input key={item} type="hidden" name="Required_Technology" value={item} />)}

                    <h3>Recommended Employees {project.Project_Type ? `— ${project.Project_Type}` : ""}</h3>
                 
                    <div className="project-modal__recommendations">
                        {recommendedEmployees.map((employee) => {
                            const id = String(employee.employee_id);
                            const checked = selectedEmployeeIds.has(id);
                            return <label key={id} className="project-modal__recommendation">
                                <input type="checkbox" checked={checked} onChange={() => checked ? removeEmployee(id) : addEmployee(employee)} />
                                <span><strong>{employee.employee_name || employee.name || id}</strong><small>{id} · {employee.department || "Department not specified"} · {employee.years_experience ?? 0} years · {employee.matching_skills?.length ? `Skills: ${employee.matching_skills.join(", ")}` : employee.project_type_match ? "Project type match" : "Manual selection available"}</small></span>
                            </label>;
                        })}
                    </div>
                    <div className="project-modal__lookup">
                        <input placeholder="Employee ID" value={employeeId} onChange={(event) => setEmployeeId(event.target.value)} />
                        <button type="button" onClick={lookupEmployee} disabled={!employeeId.trim()}>Find & Add Employee</button>
                    </div>
                    {selectedEmployees.length > 0 && <div className="project-modal__selected">
                        <strong>Selected team ({selectedEmployees.length})</strong>
                        {selectedEmployees.map((employee) => <div key={employee.employee_id}>
                            <span>{employee.employee_name || employee.name || employee.employee_id} ({employee.employee_id})</span>
                            <button type="button" onClick={() => removeEmployee(employee.employee_id)}>Remove</button>
                        </div>)}
                    </div>}
                    {selectedEmployees.map((employee) => <input key={employee.employee_id} type="hidden" name="Employee_ID" value={employee.employee_id} />)}

                    <h3>Clients / Stakeholders</h3>
                    <p>Clients are selected by their registered Client ID. The supplied backend has no client-by-project-type recommendation endpoint.</p>
                    <div className="project-modal__lookup">
                        <input placeholder="Client ID" value={clientId} onChange={(event) => setClientId(event.target.value)} />
                        <button type="button" onClick={lookupClient} disabled={!clientId.trim()}>Find & Add Client</button>
                    </div>
                    {selectedClients.length > 0 && <div className="project-modal__selected">
                        <strong>Selected clients ({selectedClients.length})</strong>
                        {selectedClients.map((client) => <div key={client.client_id}>
                            <span>{client.client_name || client.name || client.client_id} ({client.client_id})</span>
                            <button type="button" onClick={() => removeClient(client.client_id)}>Remove</button>
                        </div>)}
                    </div>}
                    {selectedClients.map((client) => <input key={client.client_id} type="hidden" name="Client_ID" value={client.client_id} />)}

                    {lookupError && <p className="project-modal__error" role="alert">{lookupError}</p>}
                    <div className="project-modal__footer">
                        <button type="button" className="project-modal__cancel" onClick={onClose} disabled={submitting}>Cancel</button>
                        <button type="submit" className="project-modal__submit" disabled={submitting}>{submitting ? "Creating project..." : "Create Project & Predict Risk"}</button>
                    </div>
                </form>
            </div>

            <style>{`
                .project-modal__overlay{position:fixed;inset:0;z-index:1000;background:rgba(15,23,42,.65);display:flex;align-items:center;justify-content:center;padding:20px}
                .project-modal{width:min(820px,100%);max-height:92vh;overflow-y:auto;background:#fff;border-radius:18px;box-shadow:0 24px 80px rgba(0,0,0,.25)}
                .project-modal__header{display:flex;justify-content:space-between;align-items:flex-start;padding:24px;border-bottom:1px solid #e2e8f0}
                .project-modal__header h2{margin:0 0 6px;color:#0f172a}.project-modal__header p{margin:0;color:#64748b;font-size:14px}
                .project-modal__close{border:0;background:transparent;font-size:30px;cursor:pointer;color:#64748b}
                .project-modal__form{padding:24px}.project-modal__form h3{font-size:16px;margin:22px 0 14px;color:#0f172a}.project-modal__form p{font-size:12px;color:#64748b}
                .project-modal__grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;margin-bottom:20px}.project-modal__complexity-note{display:flex;flex-direction:column;gap:7px;padding:11px;border:1px solid #dbeafe;background:#eff6ff;border-radius:9px;color:#1e3a8a;font-size:13px}.project-modal__complexity-note span{font-size:12px;color:#475569;font-weight:400}
                .project-modal__grid label{display:flex;flex-direction:column;gap:8px;font-size:13px;font-weight:600;color:#475569}
                .project-modal__grid input,.project-modal__grid select,.project-modal__lookup input{width:100%;box-sizing:border-box;border:1px solid #cbd5e1;border-radius:9px;padding:11px;background:#fff;color:#0f172a}
                .project-modal__technologies{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:15px}.project-modal__technologies label{display:flex;align-items:center;gap:7px;border:1px solid #e2e8f0;padding:9px 12px;border-radius:9px;font-size:13px;color:#334155}
                .project-modal__lookup{display:flex;gap:10px;margin:12px 0 18px}.project-modal__lookup button,.project-modal__selected button{white-space:nowrap;border:1px solid #2563eb;background:#eff6ff;color:#1d4ed8;border-radius:9px;padding:10px 14px;cursor:pointer}
                .project-modal__recommendations{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.project-modal__recommendation{display:flex;gap:10px;align-items:flex-start;border:1px solid #e2e8f0;border-radius:9px;padding:11px;color:#334155;font-size:13px}.project-modal__recommendation span{display:flex;flex-direction:column;gap:4px}.project-modal__recommendation small{color:#64748b}
                .project-modal__selected{border:1px solid #dbeafe;background:#f8fbff;border-radius:10px;padding:12px;margin:12px 0}.project-modal__selected>strong{display:block;margin-bottom:8px;color:#1e3a8a}.project-modal__selected>div{display:flex;justify-content:space-between;align-items:center;gap:10px;padding:5px 0;color:#334155;font-size:13px}.project-modal__selected button{padding:5px 9px}
                .project-modal__error{color:#b91c1c;background:#fef2f2;padding:10px;border-radius:8px}.project-modal__footer{display:flex;justify-content:flex-end;gap:12px;margin-top:24px;padding-top:18px;border-top:1px solid #e2e8f0}.project-modal__footer button{border-radius:9px;padding:12px 18px;font-weight:600;cursor:pointer}.project-modal__cancel{border:1px solid #cbd5e1;background:#fff;color:#334155}.project-modal__submit{border:0;background:#2563eb;color:#fff}
                @media(max-width:650px){.project-modal__grid,.project-modal__recommendations{grid-template-columns:1fr}.project-modal__lookup{flex-direction:column}}
            `}</style>
        </div>
    );
}
