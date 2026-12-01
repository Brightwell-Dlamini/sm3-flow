/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState, useRef } from "react";
import { BrowserRouter as Router, Routes, Route, Link, useLocation } from "react-router";
import { LayoutDashboard, Users, CreditCard, Bug, Briefcase, Box, FileText, Calendar, Compass, BarChart, Settings, MessageSquare, Workflow, Clock, Target, Cog, LogOut, MoreVertical, ChevronDown, Menu, Shield, ArrowUp } from "lucide-react";
import DashboardScreen from "./screens/DashboardScreen";
import AutomationScreen from "./screens/AutomationScreen";
import AIScreen from "./screens/AIScreen";
import LoginScreen from "./screens/LoginScreen";
import ProjectsScreen from "./screens/ProjectsScreen";
import FinancesScreen from "./screens/FinancesScreen";
import CRMScreen from "./screens/CRMScreen";
import HelpdeskScreen from "./screens/HelpdeskScreen";
import ProductsScreen from "./screens/ProductsScreen";
import TeamScreen from "./screens/TeamScreen";
import TaskListScreen from "./screens/TaskListScreen";
import TimelineOptimizerScreen from "./screens/TimelineOptimizerScreen";
import TimesheetScreen from "./screens/TimesheetScreen";
import MilestonesScreen from "./screens/MilestonesScreen";
import ReportsScreen from "./screens/ReportsScreen";
import SettingsScreen from "./screens/SettingsScreen";
import SuperAdminDashboard from "./screens/SuperAdminDashboard";
import NotificationDropdown from "./components/NotificationDropdown";
import TaskPopup from "./components/TaskPopup";
import ChatWidget from "./components/ChatWidget";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "./contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { db } from "./lib/firebase";
import { doc, onSnapshot } from "firebase/firestore";
import OnboardingTour from "./components/OnboardingTour";

function BackToTopButton() {
    const [isVisible, setIsVisible] = useState(false);

    useEffect(() => {
        const scrollArea = document.getElementById('main-scroll-area');
        if (!scrollArea) return;

        const toggleVisibility = () => {
            if (scrollArea.scrollTop > 300) {
                setIsVisible(true);
            } else {
                setIsVisible(false);
            }
        };

        scrollArea.addEventListener("scroll", toggleVisibility);
        return () => scrollArea.removeEventListener("scroll", toggleVisibility);
    }, []);

    const scrollToTop = () => {
        const scrollArea = document.getElementById('main-scroll-area');
        if (scrollArea) {
            scrollArea.scrollTo({
                top: 0,
                behavior: "smooth"
            });
        }
    };

    if (!isVisible) return null;

    return (
        <button
            onClick={scrollToTop}
            className="lg:hidden fixed bottom-6 left-1/2 -translate-x-1/2 p-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-full shadow-2xl shadow-indigo-500/50 z-[100] transition-transform active:scale-95 flex items-center gap-2"
            aria-label="Back to top"
        >
            <ArrowUp size={20} />
            <span className="text-sm font-bold pr-2">UP</span>
        </button>
    );
}

function AppContent() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [appSettings, setAppSettings] = useState<{logoURL?: string, theme?: string, orgName?: string}>({});
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [showHeaderIcons, setShowHeaderIcons] = useState(false);

  useEffect(() => {
     let unsub = () => {};
     if (user) {
         unsub = onSnapshot(doc(db, 'organizations', user!.orgCode, 'settings', 'app'), (snap) => {
             if (snap.exists()) {
                 setAppSettings(snap.data() as any);
                 if (snap.data().theme) {
                     document.documentElement.setAttribute('data-theme', snap.data().theme);
                     document.documentElement.className = snap.data().theme !== 'dark' ? `theme-${snap.data().theme}` : '';
                 }
             }
         }, (err) => console.log("Settings Snapshot Error:", err));
     }
     return () => unsub();
  }, [user]);

  useEffect(() => {
     setMobileMenuOpen(false);
  }, [location.pathname]);

  if (!user) {
    return <LoginScreen />;
  }

  const navItems = [
    { path: "/", icon: <LayoutDashboard size={18} />, label: "Dashboard" },
    { path: "/super-admin", icon: <Shield size={18} />, label: "Super Admin", hidden: user.role !== 'super_admin' },
    { path: "/projects", icon: <Briefcase size={18} />, label: "Projects" },
    { path: "/finances", icon: <CreditCard size={18} />, label: "Finances", hidden: user.role !== 'admin' && user.role !== 'finance' && user.role !== 'super_admin' },
    { path: "/crm", icon: <Users size={18} />, label: "Customers", hidden: user.role === 'employee' || user.role === 'support' },
    { path: "/team", icon: <Users size={18} />, label: "Team", hidden: user.role !== 'admin' && user.role !== 'super_admin' },
    { path: "/bugs", icon: <Bug size={18} />, label: "Helpdesk" },
    { path: "/products", icon: <Box size={18} />, label: "Products" },
    { path: "/tasks", icon: <FileText size={18} />, label: "Task List" },
    { path: "/timesheet", icon: <Clock size={18} />, label: "Timesheet" },
    { path: "/tracker", icon: <Target size={18} />, label: "Milestones" },
    { path: "/timeline-optimizer", icon: <Compass size={18} />, label: "Timeline AI" },
    { path: "/project-reports", icon: <BarChart size={18} />, label: "Reports", hidden: user.role !== 'admin' && user.role !== 'super_admin' },
    { path: "/project-setup", icon: <Cog size={18} />, label: "Settings", hidden: user.role !== 'admin' && user.role !== 'super_admin' },
  ].filter(item => !item.hidden);

  return (
    <div className="flex h-screen bg-[#05060a] text-slate-300 font-sans overflow-hidden selection:bg-indigo-500/30 w-full max-w-full transition-colors duration-300" id="app-root">
      {/* Mobile Top Bar */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-[#0a0c14] border-b border-slate-800/60 flex items-center justify-between px-4 z-[999]">
         <div className="flex items-center gap-3 min-w-0">
             <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shrink-0 overflow-hidden border border-slate-700">
               {appSettings.logoURL ? (
                  <img src={appSettings.logoURL} alt="Logo" className="w-full h-full object-cover" />
               ) : (
                  <span className="text-white font-black text-xs">S3</span>
               )}
            </div>
            <div className="flex flex-col min-w-0">
                <span className="font-black text-indigo-300 tracking-tight text-lg leading-tight truncate">{appSettings.orgName || user?.orgCode || 'Organization'}</span>
                <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase leading-none mt-0.5 truncate italic">sm3-flow</span>
            </div>
         </div>
         <button onClick={() => setMobileMenuOpen(!mobileMenuOpen)} className="text-white p-2 shrink-0 hover:bg-slate-800/30 rounded-lg transition-colors" aria-label="Toggle Menu">
             <Menu className="w-6 h-6" />
         </button>
      </div>

      {/* Mobile Sidebar Overlay */}
      {mobileMenuOpen && (
        <div 
          className="md:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-[997]"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Layout containing Sidebar and Content */}
      <aside className={`fixed md:relative top-0 left-0 bottom-0 isolate group bg-[#0a0c14] border-r border-slate-800/60 flex flex-col z-[998] transition-all duration-300 ease-in-out h-full ${mobileMenuOpen ? 'translate-x-0 w-64' : '-translate-x-full w-64 md:translate-x-0 md:w-16'}`}>
        <div className="p-4 pb-2 items-center h-16 hidden md:flex">
          <div className="flex items-center gap-3 w-full">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center shadow-lg shadow-indigo-500/20 shrink-0 overflow-hidden border border-slate-700">
              {appSettings.logoURL ? (
                 <img src={appSettings.logoURL} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                 <span className="text-white font-black text-xs">S3</span>
              )}
            </div>
            <div className={`flex flex-col min-w-0 transition-opacity duration-300 ${mobileMenuOpen ? 'opacity-100' : 'opacity-0 hidden'}`}>
                <span className="font-black text-indigo-300 tracking-tight text-lg leading-tight truncate">{appSettings.orgName || user?.orgCode || 'Organization'}</span>
                <span className="text-[10px] font-bold text-slate-500 tracking-wider uppercase leading-none mt-0.5 truncate italic">sm3-flow</span>
            </div>
          </div>
        </div>
        <div className="flex-1 overflow-y-auto px-3 mt-20 md:mt-4 hide-scrollbar">
          <nav className="space-y-2">
            {navItems.map((item) => {
              const isActive = location.pathname === item.path;
              return (
                <Link
                  key={item.path}
                  to={item.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-3 p-2.5 rounded-xl transition-colors relative group/navlink ${
                    isActive 
                      ? 'bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-inner shadow-indigo-500/5' 
                      : 'hover:bg-slate-800/40 text-slate-400 hover:text-slate-300 border border-transparent'
                  }`}
                  title={item.label}
                >
                  <div className={`w-1.5 h-1.5 rounded-full shrink-0 absolute -left-1 ${isActive ? 'bg-indigo-400 opacity-100' : 'bg-slate-700 opacity-0'}`}></div>
                  <div className="shrink-0 ml-1">{item.icon}</div>
                  <span className={`text-sm font-semibold truncate transition-opacity w-auto ${mobileMenuOpen ? 'opacity-100' : 'opacity-0 md:hidden'}`}>{item.label}</span>
                  
                  {/* Floating tooltip displayed on hover when sidebar is collapsed */}
                  <div className="absolute left-[calc(100%+8px)] top-1/2 -translate-y-1/2 bg-slate-900/95 backdrop-blur-sm border border-slate-700/80 px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-200 shadow-xl opacity-0 scale-90 origin-left pointer-events-none group-hover/navlink:opacity-100 group-hover/navlink:scale-100 transition-all duration-150 z-50 whitespace-nowrap hidden md:group-hover/navlink:block border-l-2 border-l-indigo-500">
                    {item.label}
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>
        
        <div className="mt-auto p-4 border-t border-slate-800/60 shrink-0">
          <div className={`bg-slate-900/40 rounded-2xl p-2 border border-slate-800/60 mb-4 transition-opacity w-full overflow-hidden ${mobileMenuOpen ? 'opacity-100 block' : 'opacity-0 hidden'}`}>
               <div className="flex items-center justify-between mb-2">
                 <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest truncate max-w-[100px]">{user.name}</span>
                 <span className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded-full capitalize">{user.role}</span>
               </div>
               <Button onClick={logout} variant="outline" className="w-full text-xs h-8 bg-slate-800/40 border-slate-700/50 hover:bg-slate-700/50 hover:text-slate-200">
                 Logout
               </Button>
          </div>
          <div className={`flex items-center px-1 ${mobileMenuOpen ? 'justify-between' : 'justify-center'}`}>
             <span className={`text-[10px] font-bold text-slate-500 uppercase tracking-widest ${mobileMenuOpen ? 'block' : 'hidden'}`}>Sync Status</span>
             <div className="w-2 h-2 bg-emerald-500 rounded-full shadow-[0_0_8px_rgba(16,185,129,0.6)] animate-pulse shrink-0"></div>
          </div>
        </div>
      </aside>
      
      <main className="flex-1 flex flex-col relative overflow-hidden min-w-0 pt-16 md:pt-0">
        <div className="absolute top-[-10%] right-[-5%] w-96 h-96 bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none z-0"></div>
        <div className="absolute bottom-[-10%] left-[-5%] w-80 h-80 bg-blue-600/5 rounded-full blur-[100px] pointer-events-none z-0"></div>

        <header className="h-16 border-b border-slate-800/60 flex items-center justify-between px-4 md:px-6 z-[100] shrink-0 bg-[#05060a]/80 backdrop-blur-md relative">
          <div className="flex items-center gap-2 md:gap-4">
             <div className="flex items-center gap-2 text-lg font-bold text-white capitalize px-2 py-1 -ml-2 rounded-lg">
                 {location.pathname === '/' ? 'Dashboard' : location.pathname.substring(1).replace('-', ' ')}
             </div>
          </div>
          
          <div className="flex items-center gap-2 md:gap-4 relative">
            <button onClick={() => setShowHeaderIcons(!showHeaderIcons)} className="md:hidden p-2 text-slate-400 hover:text-white transition-colors rounded-lg bg-slate-800/30">
                <MoreVertical size={18} />
            </button>
            {showHeaderIcons && (
               <div className="fixed inset-0 z-40 md:hidden" onClick={() => setShowHeaderIcons(false)}></div>
            )}
            <div className={`flex items-center gap-2 md:gap-4 ${showHeaderIcons ? 'absolute top-full mt-2 right-0 bg-[#0a0c14] border border-slate-700 p-2 md:p-0 rounded-xl shadow-xl shadow-black/50 z-50 md:static md:bg-transparent md:border-none md:shadow-none' : 'hidden md:flex'}`}>
                <div className="hidden md:flex items-center px-3 py-1.5 bg-indigo-500/10 border border-indigo-500/20 rounded-lg text-[10px] font-mono text-indigo-400 gap-2 font-bold select-all">
                    ORG: {user?.orgCode?.toUpperCase()}
                </div>
                <div className="hidden sm:flex items-center px-3 py-1.5 bg-slate-800/40 border border-slate-700/50 rounded-lg text-[10px] font-mono text-emerald-400 gap-2 font-bold shadow-[0_0_10px_rgba(16,185,129,0.1)]">
                    <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
                    SYSTEM ONLINE
                </div>
                
                {/* Notification Bell */}
                <NotificationDropdown />

                {/* Profile Dropdown Trigger */}
                <div className="flex items-center gap-2" onClick={() => setShowHeaderIcons(false)}>
                  <Link to="/project-setup" className="relative group cursor-pointer flex items-center gap-3 border border-transparent hover:border-slate-700/50 p-1 pr-1 md:pr-3 rounded-full transition-colors">
                      <div className="w-9 h-9 rounded-full bg-gradient-to-tr from-indigo-600 to-blue-400 p-[1px] shrink-0">
                      <div className="w-full h-full rounded-full bg-[#0a0c14] flex items-center justify-center overflow-hidden">
                          {user.photoURL ? (
                             <img src={user.photoURL} alt={user.name} className="w-full h-full object-cover" />
                          ) : (
                             <span className="text-xs font-bold text-white uppercase">{user.name.substring(0,2)}</span>
                          )}
                      </div>
                      </div>
                      <div className="hidden md:flex flex-col">
                          <span className="text-xs font-bold text-white leading-tight">{user.name}</span>
                          <span className="text-[10px] text-slate-400 uppercase tracking-widest leading-tight">{user.role}</span>
                      </div>
                  </Link>
                  <button onClick={logout} className="p-2 text-slate-400 hover:text-rose-400 transition-colors bg-slate-800/30 md:bg-transparent rounded-lg md:rounded-none" title="Logout">
                      <LogOut size={18} />
                  </button>
                </div>
            </div>
          </div>
        </header>
        
        <div className="flex-1 min-w-0 overflow-y-auto relative z-10 transition-colors duration-300" id="main-scroll-area">
          <Routes>
            <Route path="/" element={<DashboardScreen />} />
            <Route path="/projects" element={<ProjectsScreen />} />
            <Route path="/finances" element={<FinancesScreen />} />
            <Route path="/crm" element={<CRMScreen />} />
            <Route path="/bugs" element={<HelpdeskScreen />} />
            <Route path="/products" element={<ProductsScreen />} />
            <Route path="/team" element={<TeamScreen />} />
            <Route path="/tasks" element={<TaskListScreen />} />
            <Route path="/timeline-optimizer" element={<TimelineOptimizerScreen />} />
            <Route path="/timesheet" element={<TimesheetScreen />} />
            <Route path="/tracker" element={<MilestonesScreen />} />
            <Route path="/project-reports" element={<ReportsScreen />} />
            <Route path="/project-setup" element={<SettingsScreen />} />
            <Route path="/automations" element={<AutomationScreen />} />
            <Route path="/ai" element={<AIScreen />} />
            <Route path="/super-admin" element={<SuperAdminDashboard />} />
            <Route path="*" element={<div className="p-8 text-center text-slate-500">Module coming soon...</div>} />
          </Routes>
          <div className="p-4 text-center mt-auto">
             <span className="text-[10px] text-slate-600 font-medium">SM3-Flow v2 powered by SM3 Creative</span>
          </div>
          <BackToTopButton />
        </div>
      </main>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Router>
        <AppContent />
        <Toaster theme="dark" closeButton className="bg-slate-900 border-slate-800" />
        <TaskPopup />
        <ChatWidget />
        <OnboardingTour />
      </Router>
    </AuthProvider>
  );
}

