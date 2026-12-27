import React, { useEffect, useState } from "react";
import { useNavigate, useLocation, Outlet } from "react-router-dom";

import logoDark from "../../assets/dark.png";
import logoLight from "../../assets/light.png";

import projectManagerIcon from "../../assets/projectmanager.svg";
import crmIcon from "../../assets/crm.svg";
import financeIcon from "../../assets/finance.svg";
import hrIcon from "../../assets/hr.svg";
import analyticsIcon from "../../assets/analytics.svg";
import notificationIcon from "../../assets/notification.svg";
import tasksIcon from "../../assets/tasks.svg";
import settingsIcon from "../../assets/settings.svg";
import moonIcon from "../../assets/moon.svg";

import "./UserHome.css";

const API_URL = "http://localhost:8000/api/auth/me/";
const LOGOUT_API_URL = "http://localhost:8000/api/auth/logout/";

const UserHome = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [collapsed, setCollapsed] = useState(false);
  const [crmMenuOpen, setCrmMenuOpen] = useState(
    location.pathname.startsWith("/crm")
  );
  const [hrMenuOpen, setHrMenuOpen] = useState(
    location.pathname.startsWith("/hr")
  );

  const crmSubModules = [
    {
      name: "View & Edit",
      path: "/crm/view-edit",
    },
    {
      name: "Dashboard",
      path: "/crm/dashboard",
    },
  ];

  const hrSubModules = [
    {
      name: "Overview",
      path: "/hr/overview",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      name: "Organization",
      path: "/hr/organization",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 21h18" />
          <path d="M5 21V5l7-2v18" />
          <path d="M12 8h7v13" />
          <path d="M8 7h1M8 11h1M8 15h1M15 11h1M15 15h1" />
        </svg>
      ),
    },
    {
      name: "Time",
      path: "/hr/time",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <path d="M12 7v5l3 2" />
        </svg>
      ),
    },
    {
      name: "Recruitment board",
      path: "/hr/recruitment-board",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="7" width="18" height="13" rx="2" />
          <path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 12h18M10 12v2h4v-2" />
        </svg>
      ),
    },
    {
      name: "Payroll",
      path: "/hr/payroll",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="2.5" />
          <path d="M16 12h5v3h-5a1.5 1.5 0 0 1 0-3z" />
          <path d="M3 9h18" />
        </svg>
      ),
    },
    {
      name: "Leave",
      path: "/hr/leave",
      icon: (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <rect x="3" y="4" width="18" height="18" rx="2" />
          <path d="M16 2v4M8 2v4M3 10h18" />
        </svg>
      ),
    },
  ];

  const [darkMode, setDarkMode] = useState(
    () => localStorage.getItem("orbitLoginTheme") === "dark"
  );

  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (location.pathname.startsWith("/crm") && location.pathname !== "/crm") {
      setCrmMenuOpen(true);
    }
  }, [location.pathname]);

  useEffect(() => {
    if (location.pathname.startsWith("/hr") && location.pathname !== "/hr") {
      setHrMenuOpen(true);
    }
  }, [location.pathname]);

  // Keep the Home theme synchronized with the saved Login theme.
  useEffect(() => {
    localStorage.setItem("orbitLoginTheme", darkMode ? "dark" : "light");
  }, [darkMode]);

  // Apply the saved theme when returning to Home.
  useEffect(() => {
    const savedTheme = localStorage.getItem("orbitLoginTheme");
    setDarkMode(savedTheme === "dark");
  }, [location.key]);

  // Load the authenticated user.
  useEffect(() => {
    let cancelled = false;

    const loadUser = async () => {
      const authMethod = sessionStorage.getItem("orbitAuthMethod");
      const savedUser = localStorage.getItem("orbitUser");

      try {
        if (!authMethod) {
          navigate("/login", { replace: true });
          return;
        }

        // Password login.
        if (authMethod === "password") {
          if (!savedUser) {
            navigate("/login", { replace: true });
            return;
          }

          let parsedUser;

          try {
            parsedUser = JSON.parse(savedUser);
          } catch {
            localStorage.removeItem("orbitUser");
            sessionStorage.removeItem("orbitAuthMethod");
            navigate("/login", { replace: true });
            return;
          }

          if (!parsedUser || typeof parsedUser !== "object") {
            localStorage.removeItem("orbitUser");
            sessionStorage.removeItem("orbitAuthMethod");
            navigate("/login", { replace: true });
            return;
          }

          if (!cancelled) {
            setUser(parsedUser);
          }

          return;
        }

        // Google / SSO login.
        if (authMethod === "sso") {
          const response = await fetch(API_URL, {
            method: "GET",
            credentials: "include",
            headers: {
              Accept: "application/json",
            },
          });

          let data = {};

          try {
            data = await response.json();
          } catch {
            // The response may not contain JSON.
          }

          if (!response.ok) {
            throw new Error(
              data.detail ||
                data.error ||
                `Unable to load user (${response.status})`
            );
          }

          const currentUser = data.user ?? data;

          if (
            !currentUser ||
            typeof currentUser !== "object" ||
            Array.isArray(currentUser)
          ) {
            throw new Error("Invalid user information received.");
          }

          if (cancelled) return;

          setUser(currentUser);

          localStorage.setItem("orbitUser", JSON.stringify(currentUser));

          if (data.access_token) {
            localStorage.setItem("access_token", data.access_token);
          }

          return;
        }

        // Unknown authentication method.
        sessionStorage.removeItem("orbitAuthMethod");
        navigate("/login", { replace: true });
      } catch (err) {
        if (cancelled) return;

        console.error("Authentication error:", err);

        localStorage.removeItem("orbitUser");
        sessionStorage.removeItem("orbitAuthMethod");

        navigate("/login", { replace: true });
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    };

    loadUser();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  // Keep the existing user name and role.
  const fullName = user
    ? [user.first_name, user.last_name].filter(Boolean).join(" ")
    : "";

  const mainModules = [
    {
      name: "Project Management",
      path: "/project-management",
      icon: projectManagerIcon,
    },
    {
      name: "CRM",
      path: "/crm",
      icon: crmIcon,
    },
    {
      name: "Accounting & Finance",
      path: "/accounting-finance",
      icon: financeIcon,
    },
    {
      name: "HR",
      path: "/hr",
      icon: hrIcon,
    },
    {
      name: "Reports & Analytics",
      path: "/reports-analytics",
      icon: analyticsIcon,
    },
  ];

  const otherModules = [
    {
      name: "Notifications",
      path: "/notifications",
      icon: notificationIcon,
    },
    {
      name: "Tasks",
      path: "/tasks",
      icon: tasksIcon,
    },
    {
      name: "Settings",
      path: "/settings",
      icon: settingsIcon,
    },
  ];

  const openModule = (path) => {
    navigate(path);
  };

  const handleLogout = async () => {
    try {
      const accessToken = localStorage.getItem("access_token");

      await fetch(LOGOUT_API_URL, {
        method: "POST",
        credentials: "include",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
          ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
        },
      });
    } catch (err) {
      console.error("Logout request failed:", err);
    } finally {
      localStorage.removeItem("access_token");
      localStorage.removeItem("refresh_token");
      localStorage.removeItem("orbitUser");
      sessionStorage.removeItem("orbitAuthMethod");

      navigate("/login", { replace: true });
    }
  };

  const renderModule = (module) => {
    if (module.name !== "CRM" && module.name !== "HR") {
      return (
        <button
          type="button"
          key={module.path}
          className={`module-link ${
            location.pathname === module.path ||
            location.pathname.startsWith(`${module.path}/`)
              ? "active"
              : ""
          }`}
          onClick={() => openModule(module.path)}
          title={collapsed ? module.name : ""}
        >
          <img
            src={module.icon}
            alt=""
            className="nav-icon"
            aria-hidden="true"
          />
          {!collapsed && <span>{module.name}</span>}
        </button>
      );
    }

    if (module.name === "HR") {
      return (
        <div className="crm-module-wrapper" key={module.path}>
          <button
            type="button"
            className={`module-link crm-main-link ${
              location.pathname.startsWith("/hr") ? "active" : ""
            }`}
            onClick={() => {
              navigate("/hr");
              setHrMenuOpen((prev) => !prev);
            }}
            title={collapsed ? module.name : ""}
          >
            <img
              src={module.icon}
              alt=""
              className="nav-icon"
              aria-hidden="true"
            />
            {!collapsed && <span>HR</span>}
          </button>

          {hrMenuOpen && !collapsed && (
            <div className="crm-submenu">
              {hrSubModules.map((subModule) => (
                <button
                  type="button"
                  key={subModule.path}
                  className={`crm-submenu-link ${
                    location.pathname === subModule.path ||
                    location.pathname.startsWith(`${subModule.path}/`)
                      ? "active"
                      : ""
                  }`}
                  onClick={() => navigate(subModule.path)}
                >
                  {subModule.icon}
                  <span>{subModule.name}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      );
    }

    // CRM مع القائمة الفرعية
    return (
      <div className="crm-module-wrapper" key={module.path}>
        <button
          type="button"
          className={`module-link crm-main-link ${
            location.pathname.startsWith("/crm") ? "active" : ""
          }`}
          onClick={() => {
            navigate("/crm");
            setCrmMenuOpen((prev) => !prev);
          }}
          title={collapsed ? module.name : ""}
        >
          <img
            src={module.icon}
            alt=""
            className="nav-icon"
            aria-hidden="true"
          />
          {!collapsed && <span>CRM</span>}
        </button>

        {crmMenuOpen && !collapsed && (
          <div className="crm-submenu">
            {crmSubModules.map((subModule) => (
              <button
                type="button"
                key={subModule.path}
                className={`crm-submenu-link ${
                  location.pathname === subModule.path ? "active" : ""
                }`}
                onClick={() => navigate(subModule.path)}
              >
                {subModule.name === "View & Edit" && (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M12 20h9" />
                    <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L9 17l-4 1 1-4Z" />
                  </svg>
                )}

                {subModule.name === "Dashboard" && (
                  <svg viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="3" y="3" width="8" height="8" rx="1.5" />
                    <rect x="13" y="3" width="8" height="5" rx="1.5" />
                    <rect x="13" y="10" width="8" height="11" rx="1.5" />
                    <rect x="3" y="13" width="8" height="8" rx="1.5" />
                  </svg>
                )}

                <span>{subModule.name}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    );
  };

  if (loading) {
    return (
      <main className={`home-page ${darkMode ? "dark-mode" : ""}`}>
        <div className="home-loading">Loading...</div>
      </main>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <main className={`home-page ${darkMode ? "dark-mode" : ""}`}>
      <aside className={`sidebar ${collapsed ? "collapsed" : ""}`}>
        <div className="brand-container">
          <img
            className={`home-logo ${collapsed ? "logo-collapsed" : ""}`}
            src={darkMode ? logoDark : logoLight}
            alt="Orbit logo"
          />

          <button
            className="collapse-button"
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label="Toggle sidebar"
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          >
            {collapsed ? "»" : "«"}
          </button>
        </div>

        <div className="sidebar-divider" />

        <nav className="sidebar-navigation">
          <div className="main-modules">{mainModules.map(renderModule)}</div>

          <div className="secondary-modules">
            {otherModules.map(renderModule)}

            <div className="module-link dark-mode-row">
              {!collapsed && (
                <>
                  <img
                    src={moonIcon}
                    alt=""
                    className="nav-icon"
                    aria-hidden="true"
                  />

                  <span>Dark Mode</span>
                </>
              )}

              <button
                type="button"
                className={`dark-toggle ${darkMode ? "enabled" : ""}`}
                onClick={() => setDarkMode((prev) => !prev)}
                aria-label="Toggle dark mode"
                aria-pressed={darkMode}
                title="Toggle dark mode"
              >
                <span />
              </button>
            </div>
          </div>
        </nav>

        {!collapsed && (
          <div className="sidebar-footer">
            <div
              className="home-profile-card"
              onClick={() => navigate("/")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  navigate("/");
                }
              }}
            >
              <div className="home-profile-info">
                <strong>{fullName || user.username || "User"}</strong>

                <span>{user.role_name || user.role || "Employee"}</span>
              </div>
            </div>

            <button
              type="button"
              className="home-logout-button"
              onClick={handleLogout}
            >
              Logout
            </button>
          </div>
        )}
      </aside>

      <section className="home-content">
        {location.pathname === "/home" && (
          <div className="home-dashboard">
            <p className="welcome-subtitle">ORBIT ERP</p>

            <h1>Welcome to Orbit</h1>

            <p className="welcome-message">
              Hello,{" "}
              {[user?.first_name, user?.last_name].filter(Boolean).join(" ") ||
                user?.full_name ||
                user?.username ||
                "User"}
              ! We're glad to have you here.
            </p>

            <div className="user-details-card">
              <div className="user-details-header">
                <div>
                  <h2>
                    {[user?.first_name, user?.last_name]
                      .filter(Boolean)
                      .join(" ") ||
                      user?.full_name ||
                      user?.username ||
                      "User"}
                  </h2>

                  <p className="user-role">
                    {user?.role_name ||
                      (typeof user?.role === "string" ? user.role : null) ||
                      user?.user_type ||
                      "Employee"}
                  </p>
                </div>
              </div>

              <div className="details-divider" />

              <h3>Account Details</h3>

              <div className="user-details-grid">
                {Object.entries(user || {})
                  .filter(
                    ([key, value]) =>
                      !/password|token|secret|cookie|authorization|session|csrf/i.test(
                        key
                      ) &&
                      value !== null &&
                      value !== undefined &&
                      typeof value !== "object" &&
                      value !== ""
                  )
                  .map(([key, value]) => (
                    <div className="detail-item" key={key}>
                      <span className="detail-label">
                        {key
                          .replace(/_/g, " ")
                          .replace(/([a-z])([A-Z])/g, "$1 $2")
                          .replace(/\b\w/g, (letter) => letter.toUpperCase())}
                      </span>

                      <span className="detail-value">{String(value)}</span>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}

        <Outlet context={{ user }} />
      </section>
    </main>
  );
};

export default UserHome;
