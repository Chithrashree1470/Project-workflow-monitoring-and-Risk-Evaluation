import { useMemo, useState } from "react";

const MANAGER_STATUSES = ["TO_DO", "IN_PROGRESS", "IN_REVIEW", "CLOSED"];
const EMPLOYEE_STATUSES = ["TO_DO", "IN_PROGRESS", "IN_REVIEW"];

function normalizeId(value) {
    return value === null || value === undefined ? "" : String(value).trim();
}
function normalizeStatus(value) {
    return String(value || "TO_DO").trim().toUpperCase().replaceAll(" ", "_");
}
function statusLabel(value) {
    return value.replaceAll("_", " ");
}

export default function TaskSection({
    projectId,
    tasks = [],
    role,
    subjectId,
    members = [],
    onCreate,
    onUpdate,
    onDelete
}) {
    const [loadingTask, setLoadingTask] = useState(null);
    const [message, setMessage] = useState("");
    const [showCreate, setShowCreate] = useState(false);
    const [creating, setCreating] = useState(false);
    const [formError, setFormError] = useState("");
    const [form, setForm] = useState({
        title: "", description: "", priority: "Medium", status: "TO_DO",
        deadline: "", estimated_hours: "8", task_type: "Development", assigned_to: ""
    });

    const normalizedRole = String(role || "").trim().toLowerCase();
    const isManager = normalizedRole === "manager";
    const isEmployee = normalizedRole === "employee";
    const isClient = normalizedRole === "client";
    const employeeId = normalizeId(subjectId);

    const visibleTasks = useMemo(() => {
        if (isEmployee) {
            if (!employeeId) return [];
            return tasks.filter(task => normalizeId(task.assigned_to) === employeeId);
        }
        return isManager || isClient ? tasks : [];
    }, [tasks, isEmployee, isManager, isClient, employeeId]);

    async function updateStatus(taskId, status) {
        if ((!isManager && !isEmployee) || !onUpdate) return;
        try {
            setLoadingTask(taskId);
            setMessage("");
            await onUpdate(taskId, { status });
            setMessage("Task status updated. Project progress has been refreshed.");
        } catch (error) {
            setMessage(error.message || "Failed to update task status.");
        } finally {
            setLoadingTask(null);
        }
    }

    async function createTask(event) {
        event.preventDefault();
        setFormError("");
        if (!form.title.trim()) return setFormError("Enter a task title.");
        if (!form.deadline) return setFormError("Select a task deadline.");
        if (!form.estimated_hours || Number(form.estimated_hours) <= 0) return setFormError("Estimated hours must be greater than zero.");
        if (isEmployee && !employeeId) return setFormError("Employee ID is unavailable.");
        if (isManager && !form.assigned_to) return setFormError("Select an employee to assign this task.");

        const payload = {
            project_id: projectId,
            title: form.title.trim(),
            description: form.description.trim(),
            priority: form.priority,
            status: "TO_DO",
            deadline: form.deadline,
            estimated_hours: Number(form.estimated_hours),
            task_type: form.task_type,
            assigned_to: isEmployee ? employeeId : form.assigned_to,
            created_by: isEmployee ? employeeId : "MANAGER"
        };

        try {
            setCreating(true);
            await onCreate(payload);
            setForm({ title: "", description: "", priority: "Medium", status: "TO_DO", deadline: "", estimated_hours: "8", task_type: "Development", assigned_to: "" });
            setShowCreate(false);
            setMessage("Task created successfully.");
        } catch (error) {
            setFormError(error.message || "Unable to create task.");
        } finally {
            setCreating(false);
        }
    }

    async function deleteTask(taskId) {
        if (!isManager || !onDelete || !window.confirm("Delete this task?")) return;
        try {
            setLoadingTask(taskId);
            setMessage("");
            await onDelete(taskId);
            setMessage("Task deleted.");
        } catch (error) {
            setMessage(error.message || "Failed to delete task.");
        } finally {
            setLoadingTask(null);
        }
    }

    const emptyMessage = isEmployee
        ? (!employeeId ? "Employee identity is unavailable. Assigned tasks cannot be loaded." : "No tasks are assigned to you.")
        : (!isManager && !isClient ? "This role does not have permission to view tasks." : "No tasks found for this project.");

    return (
        <section className="project-section">
            <div className="task-section-heading">
                <h2>Tasks ({visibleTasks.length})</h2>
                {(isManager || isEmployee) && <button
    type="button"
    className="primary-button"
    onClick={() => {
        setFormError("");
        setShowCreate(true);
    }}
>
    + Add Task
</button>}
            </div>
            {message && <p className="section-message" role="status">{message}</p>}
            <div className="table-wrapper">
                <table className="project-table task-table">
                    <thead><tr>
                        <th>Task</th><th>Assignee</th><th>Priority</th><th>Status</th><th>Deadline</th><th>Estimate</th>
                        {isManager && <th>Action</th>}
                    </tr></thead>
                    <tbody>
                        {visibleTasks.map(task => {
                            const id = task.task_id;
                            const status = normalizeStatus(task.status);
                            const statuses = isEmployee ? EMPLOYEE_STATUSES : MANAGER_STATUSES;
                            return <tr key={id}>
                                <td><strong>{task.title || task.task_name || "Untitled"}</strong>{task.description && <small>{task.description}</small>}</td>
                                <td>{task.assigned_to || "Unassigned"}</td>
                                <td>{task.priority || "—"}</td>
                                <td>{(isClient || (isEmployee && status === "CLOSED")) ? <span>{statusLabel(status)}</span> : <select value={statuses.includes(status) ? status : "TO_DO"} disabled={loadingTask === id} onChange={event => updateStatus(id, event.target.value)}>{statuses.map(value => <option key={value} value={value}>{statusLabel(value)}</option>)}</select>}</td>
                                <td>{task.deadline || "—"}</td><td>{task.estimated_hours ?? "—"}</td>
                                {isManager && <td><button type="button" className="danger-button" disabled={loadingTask === id} onClick={() => deleteTask(id)}>Delete</button></td>}
                            </tr>;
                        })}
                        {visibleTasks.length === 0 && <tr><td colSpan={isManager ? 7 : 6}>{emptyMessage}</td></tr>}
                    </tbody>
                </table>
            </div>

            {showCreate && <div className="task-modal-overlay" onMouseDown={event => { if (event.target === event.currentTarget && !creating) setShowCreate(false); }}>
                <div className="task-modal" role="dialog" aria-modal="true" aria-labelledby="task-modal-title">
                    <div className="task-modal-header"><h3 id="task-modal-title">Create Task</h3><button type="button" onClick={() => setShowCreate(false)} disabled={creating}>×</button></div>
                    <form onSubmit={createTask}>
                        <label>Task Title<input value={form.title} onChange={e => setForm(p => ({ ...p, title: e.target.value }))} required /></label>
                        <label>Description<textarea value={form.description} onChange={e => setForm(p => ({ ...p, description: e.target.value }))} rows="3" /></label>
                        <div className="task-modal-grid">
                            <label>Priority<select value={form.priority} onChange={e => setForm(p => ({ ...p, priority: e.target.value }))}><option>Low</option><option>Medium</option><option>High</option><option>Critical</option></select></label>
                            <label>Task Type<select value={form.task_type} onChange={e => setForm(p => ({ ...p, task_type: e.target.value }))}><option>Planning</option><option>Design</option><option>Development</option><option>Testing</option><option>Deployment</option><option>Documentation</option></select></label>
                            <label>Deadline<input type="date" value={form.deadline} onChange={e => setForm(p => ({ ...p, deadline: e.target.value }))} required /></label>
                            <label>Estimated Hours<input type="number" min="0.5" step="0.5" value={form.estimated_hours} onChange={e => setForm(p => ({ ...p, estimated_hours: e.target.value }))} required /></label>
                        </div>
                        {isManager && <label>Assign Employee<select value={form.assigned_to} onChange={e => setForm(p => ({ ...p, assigned_to: e.target.value }))} required><option value="">Select employee</option>{members.map(member => <option key={member.employee_id} value={member.employee_id}>{member.employee_name || member.name || member.employee_id} ({member.employee_id})</option>)}</select></label>}
                        {isEmployee && <p className="task-modal-note">This task will be assigned to your employee ID: {employeeId}</p>}
                        {formError && <p className="task-modal-error" role="alert">{formError}</p>}
                        <div className="task-modal-actions"><button type="button" onClick={() => setShowCreate(false)} disabled={creating}>Cancel</button><button type="submit" disabled={creating}>{creating ? "Creating..." : "Create Task"}</button></div>
                    </form>
                </div>
                <style>{`.task-modal-overlay{position:fixed;inset:0;z-index:3000;background:rgba(2,6,23,.65);display:flex;align-items:center;justify-content:center;padding:18px}.task-modal{width:min(620px,100%);max-height:90vh;overflow:auto;background:#fff;color:#0f172a;border-radius:14px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.25)}.task-modal-header{display:flex;justify-content:space-between;align-items:center;margin-bottom:18px}.task-modal-header h3{margin:0}.task-modal-header button{border:0;background:none;font-size:25px;cursor:pointer}.task-modal form{display:grid;gap:13px}.task-modal label{display:grid;gap:6px;font-size:13px;font-weight:600;color:#334155}.task-modal input,.task-modal select,.task-modal textarea{width:100%;box-sizing:border-box;padding:10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#0f172a;font:inherit}.task-modal-grid{display:grid;grid-template-columns:1fr 1fr;gap:12px}.task-modal-actions{display:flex;justify-content:flex-end;gap:10px;margin-top:8px}.task-modal-actions button{padding:10px 16px;border-radius:8px;border:1px solid #cbd5e1;cursor:pointer}.task-modal-actions button[type=submit]{background:#2563eb;color:white;border:0}.task-modal-error{color:#b91c1c;background:#fef2f2;padding:9px;border-radius:8px}.task-modal-note{font-size:12px;color:#475569}@media(max-width:560px){.task-modal-grid{grid-template-columns:1fr}.task-section-heading{align-items:flex-start;gap:10px;flex-direction:column}}`}</style>
            </div>}
            <style>{`.task-section-heading{display:flex;justify-content:space-between;align-items:center;gap:12px}.task-section-heading h2{margin:0}`}</style>
        </section>
    );
}
