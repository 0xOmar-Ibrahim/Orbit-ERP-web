
import React, { Component } from "react";
import "../Themes/App.css";

import {
  Route,
  Routes,
  Navigate,
  Outlet,
} from "react-router-dom";

import LoginForm from "./AdminLoginPage/LoginForm";
import EmoloyeesPage from "./EmployeesManagement/EmployeesPage";
import AddEmployeePage from "./AddEmployee/AddEmployeePage";
import UserForm from "./UserLoginPage/UserForm";
import SignUp from "./SignUpPage/SignUp";
import UserHome from "./UseHomePage/UserHome";
import ChangePassword from "./UserLoginPage/ChangePassword";

import ProjectManagement from "./ProjectManagement/ProjectManagement";
import CRM from "./CRM/CRM";
import AccountingFinance from "./AccountingFinance/AccountingFinance";
import HR from "./HR/HR";
import HROverview from "./HR/Overview/Overview";
import HRContracts from "./HR/Contracts/Contracts";
import HRDocuments from "./HR/Documents/Documents";
import HRHistory from "./HR/History/History";
import HRSkills from "./HR/Skills/Skills";
import HRAttendance from "./HR/Attendance/Attendance";
import HRLeave from "./HR/Leave/LeaveRequest";
import Organization from "./HR/RecruitmentBoard/Organization";
import RecruitmentBoard from "./HR/RecruitmentBoard/RecruitmentBoard";
import ReportsAnalytics from "./ReportsAnalytics/ReportsAnalytics";
import Notifications from "./Notifications/Notifications";
import Tasks from "./Tasks/Tasks";
import Settings from "./Settings/Settings";
import ViewEditCRM from "./CRM/ViewEditCRM/ViewEdit";
import CRMDashboard from "./CRM/Dashboard/Dashboard";

// Protect pages that require login
function ProtectedRoute() {
  const user = localStorage.getItem("orbitUser");
  const authMethod = sessionStorage.getItem("orbitAuthMethod");

  if (!authMethod) {
    return <Navigate to="/login" replace />;
  }

  if (authMethod === "password" && !user) {
    return <Navigate to="/login" replace />;
  }

  return <Outlet />;
}

class App extends Component {
  render() {
    return (
      <Routes>
        {/* Default page */}
        <Route
          path="/"
          element={<Navigate to="/login" replace />}
        />

        {/* Public pages */}
        <Route path="/login" element={<UserForm />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/admin" element={<LoginForm />} />
        <Route
          path="/change-password"
          element={<ChangePassword />}
        />

        {/* Protected pages with shared Sidebar */}
        <Route element={<ProtectedRoute />}>
          <Route element={<UserHome />}>
            {/* Account Details / Home */}
            <Route
              index
              element={<Navigate to="/home" replace />}
            />
            <Route path="home" element={null} />

            {/* Main modules */}
            <Route
              path="project-management"
              element={<ProjectManagement />}
            />
{/* CRM Module */}
<Route path="crm" element={<CRM />} />
<Route path="crm/view-edit" element={<ViewEditCRM />} />
<Route path="crm/dashboard" element={<CRMDashboard />} />
            <Route
              path="accounting-finance"
              element={<AccountingFinance />}
            />
            <Route path="organization" element={<Organization />} />
            <Route path="recruitment" element={<RecruitmentBoard />} />
            <Route path="recruitment/:jobId" element={<RecruitmentBoard />} />
            <Route path="hr" element={<HR />}>
              <Route index element={<HROverview />} />
              <Route path="contracts" element={<HRContracts />} />
              <Route path="documents" element={<HRDocuments />} />
              <Route path="history" element={<HRHistory />} />
              <Route path="skills" element={<HRSkills />} />
              <Route path="attendance" element={<HRAttendance />} />
              <Route path="leave" element={<HRLeave />} />
            </Route>
            <Route
              path="reports-analytics"
              element={<ReportsAnalytics />}
            />

            {/* Other modules */}
            <Route
              path="notifications"
              element={<Notifications />}
            />
            <Route path="tasks" element={<Tasks />} />
            <Route path="settings" element={<Settings />} />

            {/* Employees pages */}
            <Route
              path="employees"
              element={<EmoloyeesPage />}
            />
            <Route
              path="employees/add"
              element={<AddEmployeePage />}
            />
          </Route>
        </Route>

        {/* Unknown paths */}
        <Route
          path="*"
          element={<Navigate to="/home" replace />}
        />
      </Routes>
    );
  }
}

export default App;
