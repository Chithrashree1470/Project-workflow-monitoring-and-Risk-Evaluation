import { useState } from "react";

export default function ClientsSection({ clients = [], role, onAdd, onRemove }) {
    const [clientId, setClientId] = useState("");
    const [message, setMessage] = useState("");
    const [loading, setLoading] = useState(false);

    async function addClient(event) {
        event.preventDefault();
        if (!clientId.trim()) return;
        try {
            setLoading(true);
            setMessage("");
            const result = await onAdd(clientId.trim());
            setClientId("");
            setMessage(result.message || "Client added to project.");
        } catch (error) {
            setMessage(error.message || "Unable to add client.");
        } finally {
            setLoading(false);
        }
    }

    async function removeClient(id) {
        if (!window.confirm(`Remove client ${id} from this project?`)) return;
        try {
            setLoading(true);
            setMessage("");
            const result = await onRemove(id);
            setMessage(result.message || "Client removed from project.");
        } catch (error) {
            setMessage(error.message || "Unable to remove client.");
        } finally {
            setLoading(false);
        }
    }

    return (
        <section className="project-section">
            <h2>Clients / Stakeholders ({clients.length})</h2>
            {role === "manager" && <form className="add-member-form" onSubmit={addClient}>
                <input value={clientId} onChange={(event) => setClientId(event.target.value)} placeholder="Enter Client ID" />
                <button type="submit" disabled={loading || !clientId.trim()}>{loading ? "Please wait..." : "Add Client"}</button>
            </form>}
            {message && <p className="section-message" role="status">{message}</p>}
            <div className="table-wrapper">
                <table className="project-table">
                    <thead><tr><th>Client ID</th><th>Name</th><th>Organization</th><th>Role</th><th>Email</th>{role === "manager" && <th>Action</th>}</tr></thead>
                    <tbody>
                        {clients.map((client) => <tr key={client.client_id}>
                            <td>{client.client_id}</td><td>{client.client_name || "—"}</td><td>{client.organization || "—"}</td><td>{client.role || "—"}</td><td>{client.email || "—"}</td>
                            {role === "manager" && <td><button className="danger-button" disabled={loading} onClick={() => removeClient(client.client_id)}>Remove</button></td>}
                        </tr>)}
                        {clients.length === 0 && <tr><td colSpan={role === "manager" ? 6 : 5}>No clients or stakeholders found.</td></tr>}
                    </tbody>
                </table>
            </div>
        </section>
    );
}
