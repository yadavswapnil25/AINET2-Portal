import React, { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Users, 
  Settings, 
  LayoutDashboard,
  X,
  LogOut,
  Newspaper,
  GraduationCap,
  Calendar,
  Video,
  ChevronDown,
  ChevronUp,
  User,
  FileText,
  ClipboardList,
  UserCog,
  Image,
  Mail,
  Sparkles,
  MessageSquare,
  Globe,
  Inbox,
} from 'lucide-react';
import { IoHome } from "react-icons/io5";
import { useAuth } from '../context/AuthContext';

const Sidebar = ({ isOpen, onClose }) => {
  const navigate = useNavigate();
  const { logout, user } = useAuth();

  const handleLogout = async () => {
    await logout();
    navigate('/admin/login');
  };
  const location = useLocation();
  const [openDropdown, setOpenDropdown] = useState(null);

  const menuItems = [
    { 
      icon: LayoutDashboard, 
      label: 'Dashboard', 
      path: '/admin/dashboard' 
    },
    { 
      icon: User, 
      label: 'User Management', 
      path: '/admin/users' 
    },
    // { 
    //   icon: User, 
    //   label: 'Profile', 
    //   path: '/admin/profile' 
    // },
    // { 
    //   icon: IoHome, 
    //   label: 'Home Page', 
    //   subItems: [
    //     { label: 'Highlights', path: '/admin/highlights' },
    //     { label: 'Events', path: '/admin/events' },
    //     { label: 'Partners', path: '/admin/partners' },
    //     { label: 'Gallery', path: '/admin/gallery' },
    //     { label: 'Archives', path: '/admin/archives' },
    //   ] 
    // },
    // { 
    //   icon: IoHome, 
    //   label: 'About Page', 
    //   subItems: [
    //     { label: 'News', path: '/admin/news' },
      
    //   ] 
    // },
    // { 
    //   icon: Settings, 
    //   label: 'Settings', 
    //   subItems: [
    //     { label: 'General', path: '/admin/settings' },
    //   ] 
    // },
    //      { icon: Newspaper, label: 'Publications', path: '/admin/publications' },
    //  { icon: GraduationCap, label: 'FDLectures', path: '/admin/fdlectures' },
    //  { icon: Video, label: 'Webinars', path: '/admin/webinars' },
     { 
       icon: Calendar, 
       label: 'Conference', 
       subItems: [
         { label: 'PPFs', path: '/admin/ppfs' },
         { label: 'DRFs', path: '/admin/drfs' },
       ] 
     },
     { icon: UserCog, label: 'Memberships', path: '/admin/memberships' },
     { 
       icon: Globe, 
       label: 'Website', 
       subItems: [
         { label: 'Banners', path: '/admin/banners' },
         { label: 'Highlights', path: '/admin/highlights' },
         { label: 'Partners', path: '/admin/partners' },
         { label: 'AINET Adda', path: '/admin/adda' },
         { label: 'Gallery', path: '/admin/galleries' },
         { label: 'Webinars', path: '/admin/webinars' },
       ] 
     },
     { icon: Calendar, label: 'Events', path: '/admin/events' },
     { icon: Users, label: 'Sponsors', path: '/admin/sponsors' },
     { icon: Mail, label: 'Newsletters', path: '/admin/newsletters' },
     { icon: Newspaper, label: 'News', path: '/admin/news-management' },
     { icon: MessageSquare, label: 'Feedback', path: '/admin/feedback' },
     { icon: Inbox, label: 'Contact Messages', path: '/admin/contact-messages' },
  ];

  // Auto-open dropdown if current path belongs to a subItem
  useEffect(() => {
    menuItems.forEach(item => {
      if (item.subItems) {
        const hasActiveSub = item.subItems.some(sub => location.pathname === sub.path);
        if (hasActiveSub) {
          setOpenDropdown(item.label);
        }
      }
    });
  }, [location.pathname]);

  const toggleDropdown = (label) => {
    setOpenDropdown(openDropdown === label ? null : label);
  };

  return (
    <>
      {/* Mobile Overlay */}
      {isOpen && (
        <div 
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={onClose}
        />
      )}
      
      {/* Sidebar */}
      <div className={`
        fixed lg:sticky lg:top-0 inset-y-0 left-0 z-50 w-64 bg-slate-800 text-white transform transition-transform duration-300 ease-in-out shadow-xl
        ${isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
        lg:h-screen lg:overflow-y-auto
      `}>
        {/* Header */}
        <div className="sticky top-0 bg-slate-800 z-10 flex items-center justify-between p-4 border-b border-slate-700">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 bg-teal-500 rounded-lg flex items-center justify-center font-bold text-base shadow">
             AI
            </div>
            <span className="font-semibold text-lg">AINET</span>
          </div>
          <button 
            onClick={onClose}
            className="lg:hidden p-1 hover:bg-slate-700 rounded transition-colors"
          >
            <X size={16} />
          </button>
        </div>
        
        {/* Navigation */}
        <nav className="mt-6 px-2 pb-20">
          {menuItems.map((item, index) => {
            const isActive = location.pathname === item.path;
            const hasActiveSub = item.subItems?.some(sub => location.pathname === sub.path);
            const isDropdownOpen = openDropdown === item.label;

            if (item.subItems) {
              return (
                <div key={index} className="mb-1">
                  <button
                    onClick={() => toggleDropdown(item.label)}
                    className={`
                      flex items-center justify-between cursor-pointer w-full px-3 py-2.5 text-sm font-medium transition-all duration-200 rounded-md
                      ${(isDropdownOpen || hasActiveSub)
                        ? 'bg-slate-700 text-teal-400 border-r-2 border-teal-400' 
                        : 'text-slate-300 hover:bg-slate-700 hover:text-white'}
                    `}
                  >
                    <div className="flex items-center">
                      <item.icon className="mr-3 flex-shrink-0" size={18} />
                      <span className="truncate">{item.label}</span>
                    </div>
                    {isDropdownOpen ? (
                      <ChevronUp size={16} className="flex-shrink-0" />
                    ) : (
                      <ChevronDown size={16} className="flex-shrink-0" />
                    )}
                  </button>

                  {isDropdownOpen && (
                    <div className="mt-1 ml-4 bg-slate-700 rounded-md overflow-hidden">
                      {item.subItems.map((sub, subIndex) => {
                        const isSubActive = location.pathname === sub.path;
                        return (
                          <Link
                            key={subIndex}
                            to={sub.path}
                            onClick={onClose}
                            className={`
                              block py-2 px-3 text-sm transition-colors duration-200 hover:bg-slate-600
                              ${isSubActive 
                                ? 'text-teal-400 font-semibold bg-slate-600' 
                                : 'text-slate-300 hover:text-white'}
                            `}
                          >
                            {sub.label}
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={index}
                to={item.path}
                onClick={onClose}
                className={`
                  flex items-center px-3 py-2.5 text-sm font-medium transition-all duration-200 rounded-md mb-1
                  ${isActive 
                    ? 'bg-slate-700 text-teal-400 border-r-2 border-teal-400' 
                    : 'text-slate-300 hover:bg-slate-700 hover:text-white'}
                `}
              >
                <item.icon className="mr-3 flex-shrink-0" size={18} />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Logout Button - Sticky Bottom */}
        <div className="absolute bottom-0 left-0 right-0 bg-slate-800 border-t border-slate-700 p-4">
          {user && (
            <div className="mb-3 px-2 pb-2 border-b border-slate-700">
              <p className="text-xs text-slate-400 truncate">{user.email}</p>
            </div>
          )}
          <button 
            onClick={handleLogout}
            className="flex items-center text-slate-300 hover:text-white text-sm font-medium w-full hover:bg-slate-700 p-2 rounded-md transition-colors"
          >
            <LogOut size={18} className="mr-3 flex-shrink-0" />
            <span className="truncate">Logout</span>
          </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
