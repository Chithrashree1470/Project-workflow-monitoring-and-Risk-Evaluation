import { useEffect, useState } from "react";
import {
    Activity,
    ArrowLeft,
    ArrowUpRight,
    BriefcaseBusiness,
    Building2,
    ShieldCheck,
    UserRound
} from "lucide-react";

import ProjectDetails from "./pages/ProjectDetails";
import ManagerDashboard from "./pages/ManagerDashboard";
import RoleProjectsDashboard from "./components/project/RoleProjectsDashboard";
import { getDashboardProjects } from "./services/projectService";
import { getRoleProjects, validateRoleId } from "./services/roleProjectsService";
import { apiRequest } from "./services/api";

import "./styles/dashboard.css";
import "./styles/role-access.css";

const roles = {
    manager: {
        title: "Manager workspace",
        subtitle: "Monitor projects, coordinate teams, and manage delivery.",
        icon: BriefcaseBusiness
    },
    employee: {
        title: "Employee workspace",
        subtitle: "View your assigned projects and tasks.",
        icon: UserRound
    },
    client: {
        title: "Client workspace",
        subtitle: "View your projects, progress, and risk information.",
        icon: Building2
    }
};

function getSavedWorkspace() {
    try {
        const saved = sessionStorage.getItem("infrasync_workspace");
        return saved ? JSON.parse(saved) : {};
    } catch {
        return {};
    }
}

export default function App() {
    const [role, setRole] = useState(() => {
    return getSavedWorkspace().role || "manager";
});
    const [identifier, setIdentifier] = useState("");
    const [managerUsername, setManagerUsername] = useState("");
    const [managerPassword, setManagerPassword] = useState("");
const [identity, setIdentity] = useState(() => {
    return getSavedWorkspace().identity || null;
});
const [roleProjects, setRoleProjects] = useState(() => {
    return getSavedWorkspace().roleProjects || [];
});
const [selectedProject, setSelectedProject] = useState(() => {
    return getSavedWorkspace().selectedProject || null;
});
const [activePage, setActivePage] = useState(() => {
    const saved = getSavedWorkspace();

    return saved.activePage === "project-details" ||
        saved.activePage === "role-projects"
        ? saved.activePage
        : "home";
});
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [managerProjects, setManagerProjects] = useState([]);
    const [managerAuthenticated, setManagerAuthenticated] = useState(false);

    async function openManagerDashboard() {
        setLoading(true);
        setError("");
        try {
            const result = await getDashboardProjects();
            if (result.success === false) {
                throw new Error(result.error || "Unable to load projects.");
            }
            const loadedProjects = result.projects || [];
            setManagerProjects(loadedProjects);
            setManagerAuthenticated(true);
            setActivePage("manager-dashboard");
            return loadedProjects;
        } catch (err) {
            setError(err.message || "Unable to load manager dashboard.");
            if (err.message?.toLowerCase().includes("login")) {
                setManagerAuthenticated(false);
                setActivePage("home");
            }
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
    let active = true;

    async function restoreManagerSession() {
        try {
            const status = await apiRequest("/api/manager/auth/status");
            if (active && status.authenticated) {
                setManagerAuthenticated(true);
                await openManagerDashboard();
            }
        } catch {
            // A missing session simply leaves the user on the login page.
        }
    }

    restoreManagerSession();

    return () => {
        active = false;
    };
}, []);
useEffect(() => {
    if (
        activePage === "project-details" ||
        activePage === "role-projects"
    ) {
        sessionStorage.setItem(
            "infrasync_workspace",
            JSON.stringify({
                role,
                identity,
                roleProjects,
                selectedProject,
                activePage
            })
        );
    }
}, [
    role,
    identity,
    roleProjects,
    selectedProject,
    activePage
]);

    async function managerLogin(event) {
        event.preventDefault();
        setLoading(true);
        setError("");

        try {
            const result = await apiRequest("/api/manager/login", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    username: managerUsername.trim(),
                    password: managerPassword
                })
            });

            if (!result.success) {
                throw new Error(result.error || "Manager login failed.");
            }

            setManagerPassword("");
            setManagerAuthenticated(true);
            await openManagerDashboard();
        } catch (err) {
            setError(err.message || "Unable to sign in.");
        } finally {
            setLoading(false);
        }
    }

    async function managerLogout() {
        try {
            await apiRequest("/api/manager/logout", { method: "POST" });
        } finally {
            setManagerAuthenticated(false);
            setManagerProjects([]);
            setSelectedProject(null);
            setManagerUsername("");
            setManagerPassword("");
            setError("");
            setActivePage("home");
            setRole("manager");
        }
    }

    async function enterRole(event) {
        event.preventDefault();
        setLoading(true);
        setError("");

        try {
            const cleanId = identifier.trim();
            const user = await validateRoleId(role, cleanId);
            const projects = await getRoleProjects(role, cleanId);
            setIdentity(user);
            setRoleProjects(projects);
            setActivePage("role-projects");
        } catch (err) {
            setError(err.message || "Unable to load your workspace.");
        } finally {
            setLoading(false);
        }
    }

    function openManagerProject(project) {
        setSelectedProject(project);
        setRole("manager");
        setActivePage("project-details");
    }

    function backHome() {
    sessionStorage.removeItem("infrasync_workspace");

    setActivePage("home");
    setError("");
    setIdentifier("");
    setIdentity(null);
    setSelectedProject(null);
    setRoleProjects([]);
}

    function openRoleProject(project) {
        setSelectedProject(project);
        setActivePage("project-details");
    }

    return (
        <div className="app-shell">
            <header className="topbar">
                <button className="brand" onClick={() => managerAuthenticated ? setActivePage("manager-dashboard") : backHome()}>
                    <span className="brand-mark"><Activity size={21} /></span>
                    <span>InfraSync <b>AI</b></span>
                </button>
                <div className="topbar-right">
                    <span className="status-dot" />
                    Backend connection configured
                </div>
            </header>

            {activePage === "home" && (
                <main className="home-page">
                    <section className="hero">
                        <div className="eyebrow">
                            <span className="status-dot" /> PROJECT WORKFLOW PLATFORM
                        </div>
                        <h1>Project delivery,<br /><span>in sync.</span></h1>
                        <p className="hero-copy">
                            Sign in to access the project information and tools for your workspace.
                        </p>
                        <div className="hero-stats">
                            <div><Activity size={17} /><span>Predictive risk monitoring</span></div>
                            <div><ShieldCheck size={17} /><span>Role-based project workspace</span></div>
                        </div>
                    </section>

                    <section className="portal">
                        <div className="section-heading">
                            <div>
                                <span className="eyebrow">WORKSPACE ACCESS</span>
                                <h2>Select your role</h2>
                            </div>
                            <span className="step-label">01 / 02</span>
                        </div>

                        <div className="role-grid">
                            {Object.entries(roles).map(([key, info]) => {
                                const RoleIcon = info.icon;
                                return (
                                    <button
                                        key={key}
                                        type="button"
                                        className={`role-card ${role === key ? "selected" : ""}`}
                                        onClick={() => {
                                            setRole(key);
                                            setError("");
                                            setIdentifier("");
                                        }}
                                    >
                                        <span className="role-icon"><RoleIcon size={22} /></span>
                                        <span className="role-name">
                                            {key[0].toUpperCase() + key.slice(1)}
                                        </span>
                                        <span className="role-description">{info.subtitle}</span>
                                        <span className="role-select">
                                            {role === key ? "Selected" : "Choose view"}
                                            <ArrowUpRight size={15} />
                                        </span>
                                    </button>
                                );
                            })}
                        </div>

                        {role === "manager" ? (
                            <div className="project-entry">
                                <div className="project-entry-heading">
                                    <span className="entry-icon"><BriefcaseBusiness size={19} /></span>
                                    <div>
                                        <h3>Manager Login</h3>
                                        <p>Sign in to open the manager dashboard.</p>
                                    </div>
                                </div>

                                <form className="project-form" onSubmit={managerLogin}>
                                    <label htmlFor="manager-username">Username</label>
                                    <input
                                        id="manager-username"
                                        value={managerUsername}
                                        onChange={(event) => setManagerUsername(event.target.value)}
                                        autoComplete="off"
                                        required
                                    />

                                    <label htmlFor="manager-password" style={{ marginTop: 14 }}>
                                        Password
                                    </label>
                                    <input
                                        id="manager-password"
                                        type="password"
                                        value={managerPassword}
                                        onChange={(event) => setManagerPassword(event.target.value)}
                                        autoComplete="off"
                                        required
                                    />

                                    <button
                                        type="submit"
                                        className="manager-login-button"
                                        disabled={loading || !managerUsername.trim() || !managerPassword}
                                    >
                                        {loading ? "Signing in..." : "Login to Manager Dashboard"}
                                        <ArrowUpRight size={16} />
                                    </button>
                                </form>
                            </div>
                        ) : (
                            <div className="role-access-form">
                                <form onSubmit={enterRole}>
                                    <label htmlFor="role-id">
                                        {role === "employee" ? "Employee ID" : "Client ID"}
                                    </label>
                                    <input
                                        id="role-id"
                                        value={identifier}
                                        onChange={(event) => setIdentifier(event.target.value)}
                                        placeholder={role === "employee" ? "Enter your EMP ID" : "Enter your Client ID"}
                                        autoComplete="off"
                                        required
                                    />
                                    <button type="submit" disabled={loading || !identifier.trim()}>
                                        {loading ? "Loading..." : "View my projects"}
                                        <ArrowUpRight size={16} />
                                    </button>
                                </form>
                            </div>
                        )}

                        {error && <p className="role-access-error" role="alert">{error}</p>}
                        <p className="note">
                            <ShieldCheck size={14} />
                            {role === "manager"
                                ? "Manager access requires the configured manager credentials."
                                : "Enter the ID registered in InfraSync to find your associated projects."}
                        </p>
                    </section>

                    <footer className="footer">
                        <span>INFRASYNC AI</span>
                        <span>Role-based project workspace</span>
                    </footer>
                </main>
            )}

            {activePage === "role-projects" && (
                <RoleProjectsDashboard
                    role={role}
                    identity={identity}
                    projects={roleProjects}
                    loading={false}
                    error=""
                    onSelectProject={openRoleProject}
                    onBack={backHome}
                />
            )}

            {activePage === "project-details" && (
                <main className="workspace-page">
                    <div className="workspace-toolbar">
                        <button
                            className="back-button"
                            onClick={() => role === "manager" ? openManagerDashboard() : setActivePage("role-projects")}
                        >
                            <ArrowLeft size={16} /> Back to {role === "manager" ? "manager dashboard" : "your projects"}
                        </button>
                    </div>
                    <ProjectDetails
                        projectId={selectedProject?.id ?? selectedProject?.project_id}
                        role={role}
                        subjectId={role === "employee"
                            ? identity?.employee_id
                            : identity?.client_id}
                    />
                </main>
            )}

            {activePage === "manager-dashboard" && managerAuthenticated && (
                <main className="workspace-page">
                    <div className="workspace-toolbar">
                        <span className="secure-label">
                            <ShieldCheck size={15} /> Authenticated manager
                        </span>
                        <button className="back-button" onClick={managerLogout}>
                            Logout
                        </button>
                    </div>
                    <ManagerDashboard
                        projects={managerProjects}
                        loading={loading}
                        error={error}
                        onRefresh={openManagerDashboard}
                        onOpenProject={openManagerProject}
                        onLogout={managerLogout}
                    />
                </main>
            )}
        </div>
    );
}
