import React, { Component } from "react";
import "../Themes/App.css";
import { Route, Routes, Navigate, Outlet } from "react-router-dom";

// Authentication
import LoginForm from "./AdminLoginPage/LoginForm";
import UserForm from "./UserLoginPage/UserForm";
import SignUp from "./SignUpPage/SignUp";
import UserHome from "./UseHomePage/UserHome";
import ChangePassword from "./UserLoginPage/ChangePassword";

// Employees Management
import EmoloyeesPage from "./EmployeesManagement/EmployeesPage";
import AddEmployeePage from "./AddEmployee/AddEmployeePage";

// Main Modules
import ProjectManagement from "./ProjectManagement/ProjectManagement";
import CRM from "./CRM/CRM";
import AccountingFinance from "./AccountingFinance/AccountingFinance";
import ReportsAnalytics from "./ReportsAnalytics/ReportsAnalytics";
import Notifications from "./Notifications/Notifications";
import Tasks from "./Tasks/Tasks";
import Settings from "./Settings/Settings";

// CRM Submodules
import ViewEditCRM from "./CRM/ViewEditCRM/ViewEdit";
import CRMDashboard from "./CRM/Dashboard/Dashboard";

// HR Modules
import MainTableHR from "./HR/MainTableHR";
import HR from "./HR/HR";
import HROrganization from "./HR/Organization/Organization";
import Time from "./HR/Time/Time.jsx";

import HROverview from "./HR/Overview/Overview";
import HRContracts from "./HR/Contracts/Contracts";
import HRDocuments from "./HR/Documents/Documents";
import HRHistory from "./HR/History/History";
import HRSkills from "./HR/Skills/Skills";
import HRAttendance from "./HR/Attendance/Attendance";
import Organization from "./HR/RecruitmentBoard/Organization";
import RecruitmentBoard from "./HR/RecruitmentBoard/RecruitmentBoard";
import HRLeave from "./HR/Leave/LeaveRequest";
import Payroll from "./HR/Payroll/Payroll";
import HrOverview from "./HR/HrOverview/HrOverview";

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
        {/* Public Routes */}
        <Route path="/" element={<Navigate to="/login" replace />} />
        <Route path="/login" element={<UserForm />} />
        <Route path="/signup" element={<SignUp />} />
        <Route path="/admin" element={<LoginForm />} />
        <Route path="/change-password" element={<ChangePassword />} />

        {/* Protected Routes */}
        <Route element={<ProtectedRoute />}>
          <Route element={<UserHome />}>
            <Route index element={<Navigate to="/home" replace />} />

            <Route path="home" element={null} />

            {/* Project Management */}
            <Route path="project-management" element={<ProjectManagement />} />

            {/* CRM */}
            <Route path="crm" element={<CRM />} />
            <Route path="crm/view-edit" element={<ViewEditCRM />} />
            <Route path="crm/dashboard" element={<CRMDashboard />} />

            {/* Accounting & Finance */}
            <Route path="accounting-finance" element={<AccountingFinance />} />

            {/* HR Employees Table */}
            <Route path="hr" element={<MainTableHR />} />

            {/* HR Organization */}
            <Route path="hr/organization" element={<HROrganization />} />

            {/* HR Time Management */}
            <Route path="hr/time" element={<Time />} />

            {/* HR Recruitment Board */}
            <Route path="hr/recruitment-board" element={<RecruitmentBoard />} />

            <Route
              path="hr/recruitment-board/:jobId"
              element={<RecruitmentBoard />}
            />

            {/* HR Payroll */}
            <Route path="hr/payroll" element={<Payroll />} />

            {/* HR Overview */}
            <Route path="hr/overview" element={<HrOverview />} />

            {/* HR Leave */}
            <Route path="hr/leave" element={<HRLeave />} />

            {/* Selected Employee Details and Tabs */}
            <Route path="hr/:employeeId" element={<HR />}>
              <Route index element={<HROverview />} />
              <Route path="contracts" element={<HRContracts />} />
              <Route path="documents" element={<HRDocuments />} />
              <Route path="history" element={<HRHistory />} />
              <Route path="skills" element={<HRSkills />} />
              <Route path="attendance" element={<HRAttendance />} />
              <Route path="leave" element={<HRLeave />} />
            </Route>

            {/* Reports & Analytics */}
            <Route path="reports-analytics" element={<ReportsAnalytics />} />

            {/* Other Modules */}
            <Route path="notifications" element={<Notifications />} />
            <Route path="tasks" element={<Tasks />} />
            <Route path="settings" element={<Settings />} />

            {/* Employees Management */}
            <Route path="employees" element={<EmoloyeesPage />} />
            <Route path="employees/add" element={<AddEmployeePage />} />
          </Route>
        </Route>

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/home" replace />} />
      </Routes>
    );
  }
}

export default App;
