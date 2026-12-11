
import React, { Component } from "react";
import "../Themes/App.css";
import { Route, Routes, Navigate, Outlet } from "react-router-dom";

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

// HR imports
import MainTableHR from "./HR/MainTableHR";
import HROrganization from "./HR/Organization/Organization";
import Time from "./HR/Time/Time.jsx";
import RecruitmentBoard from "./HR/RecruitmentBoard/RecruitmentBoard.jsx";

import HR from "./HR/HR";
import HROverview from "./HR/Overview/Overview";
import HRContracts from "./HR/Contracts/Contracts";
import HRDocuments from "./HR/Documents/Documents";
import HRHistory from "./HR/History/History";
import HRSkills from "./HR/Skills/Skills";
import HRAttendance from "./HR/Attendance/Attendance";
<<<<<<< HEAD

// Other modules
=======
import Organization from "./HR/RecruitmentBoard/Organization";
import RecruitmentBoard from "./HR/RecruitmentBoard/RecruitmentBoard";
>>>>>>> origin/ali-frontend
import ReportsAnalytics from "./ReportsAnalytics/ReportsAnalytics";
import Notifications from "./Notifications/Notifications";
import Tasks from "./Tasks/Tasks";
import Settings from "./Settings/Settings";

import ViewEditCRM from "./CRM/ViewEditCRM/ViewEdit";
import CRMDashboard from "./CRM/Dashboard/Dashboard";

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
                {/* Public routes */}
                <Route path="/" element={<Navigate to="/login" replace />} />
                <Route path="/login" element={<UserForm />} />
                <Route path="/signup" element={<SignUp />} />
                <Route path="/admin" element={<LoginForm />} />
                <Route path="/change-password" element={<ChangePassword />} />

                {/* Protected routes */}
                <Route element={<ProtectedRoute />}>
                    <Route element={<UserHome />}>
                        <Route index element={<Navigate to="/home" replace />} />
                        <Route path="home" element={null} />

                        {/* Project Management */}
                        <Route
                            path="project-management"
                            element={<ProjectManagement />}
                        />

<<<<<<< HEAD
                        {/* CRM */}
                        <Route path="crm" element={<CRM />} />
                        <Route path="crm/view-edit" element={<ViewEditCRM />} />
                        <Route path="crm/dashboard" element={<CRMDashboard />} />
=======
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
            </Route>
            <Route
              path="reports-analytics"
              element={<ReportsAnalytics />}
            />
>>>>>>> origin/ali-frontend

                        {/* Accounting & Finance */}
                        <Route
                            path="accounting-finance"
                            element={<AccountingFinance />}
                        />

                        {/* HR Employees Table */}
                        <Route path="hr" element={<MainTableHR />} />

                        {/* HR Organization */}
                        <Route
                            path="hr/organization"
                            element={<HROrganization />}
                        />

                        {/* HR Time Management */}
                        <Route path="hr/time" element={<Time />} />

                        {/* HR Recruitment Board */}
                        <Route
                            path="hr/recruitment-board"
                            element={<RecruitmentBoard />}
                        />

                        {/* Selected Employee Details and Tabs */}
                        <Route path="hr/:employeeId" element={<HR />}>
                            <Route index element={<HROverview />} />
                            <Route path="contracts" element={<HRContracts />} />
                            <Route path="documents" element={<HRDocuments />} />
                            <Route path="history" element={<HRHistory />} />
                            <Route path="skills" element={<HRSkills />} />
                            <Route path="attendance" element={<HRAttendance />} />
                        </Route>

                        {/* Other modules */}
                        <Route
                            path="reports-analytics"
                            element={<ReportsAnalytics />}
                        />
                        <Route
                            path="notifications"
                            element={<Notifications />}
                        />
                        <Route path="tasks" element={<Tasks />} />
                        <Route path="settings" element={<Settings />} />

                        {/* Employees Management */}
                        <Route path="employees" element={<EmoloyeesPage />} />
                        <Route
                            path="employees/add"
                            element={<AddEmployeePage />}
                        />
                    </Route>
                </Route>

                {/* Fallback */}
                <Route path="*" element={<Navigate to="/home" replace />} />
            </Routes>
        );
    }
}

export default App;
