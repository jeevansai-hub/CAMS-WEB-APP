import React, { useState } from 'react';
import { AppStateProvider, useAppState } from '@/state/AppStateContext';
import { RouterProvider, useRouter } from '@/app/router';
import { MobileShell } from '@/app/MobileShell';
import { SplashScreen } from '@/modules/auth/SplashScreen';
import { SignInScreen } from '@/modules/auth/SignInScreen';
import { FacultyHomeScreen } from '@/modules/home/FacultyHomeScreen';
import { AttendanceListScreen } from '@/modules/attendance/AttendanceListScreen';
import { StartSessionScreen } from '@/modules/attendance/StartSessionScreen';
import { ProcessingScreen } from '@/modules/attendance/ProcessingScreen';
import { ReviewScreen } from '@/modules/attendance/ReviewScreen';
import { ApprovalScreen } from '@/modules/attendance/ApprovalScreen';
import { OnboardingEntryScreen } from '@/modules/onboarding/OnboardingEntryScreen';
import { AcademicScopeScreen } from '@/modules/onboarding/AcademicScopeScreen';
import { RegNumberEntryScreen } from '@/modules/onboarding/RegNumberEntryScreen';
import { EcapLoadingScreen } from '@/modules/onboarding/EcapLoadingScreen';
import { EcapRecordScreen } from '@/modules/onboarding/EcapRecordScreen';
import { IdentityConfirmScreen } from '@/modules/onboarding/IdentityConfirmScreen';
import { ConsentScreen } from '@/modules/onboarding/ConsentScreen';
import { FaceScanScreen } from '@/modules/onboarding/FaceScanScreen';
import { OnboardingCompleteScreen } from '@/modules/onboarding/OnboardingCompleteScreen';
import { StudentsDirectoryScreen } from '@/modules/students/StudentsDirectoryScreen';
import { StudentDetailScreen } from '@/modules/students/StudentDetailScreen';
import { ReportsScreen } from '@/modules/reports/ReportsScreen';
import { MoreScreen } from '@/modules/more/MoreScreen';
import { NotificationsSheet } from '@/modules/shared/NotificationsSheet';
import { ProfileSheet } from '@/modules/shared/ProfileSheet';

const ScreenSwitch: React.FC = () => {
  const { route } = useRouter();
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const isWhiteBg = route === 'splash' || route === 'signin';

  const renderScreen = () => {
    switch (route) {
      case 'splash':
        return <SplashScreen />;
      case 'signin':
        return <SignInScreen />;
      case 'faculty-home':
        return (
          <FacultyHomeScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'attendance-list':
        return (
          <AttendanceListScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'start-session':
        return (
          <StartSessionScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'attendance-processing':
        return (
          <ProcessingScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'attendance-review':
        return (
          <ReviewScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'attendance-approval':
        return (
          <ApprovalScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'onboarding-entry':
        return <OnboardingEntryScreen />;
      case 'academic-scope':
        return <AcademicScopeScreen />;
      case 'reg-entry':
        return <RegNumberEntryScreen />;
      case 'ecap-loading':
        return <EcapLoadingScreen />;
      case 'ecap-record':
        return <EcapRecordScreen />;
      case 'identity-confirm':
        return <IdentityConfirmScreen />;
      case 'onboarding-consent':
        return <ConsentScreen />;
      case 'onboarding-scan':
        return <FaceScanScreen />;
      case 'onboarding-complete':
        return <OnboardingCompleteScreen />;
      case 'students-directory':
        return (
          <StudentsDirectoryScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'student-detail':
        return (
          <StudentDetailScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'reports':
        return (
          <ReportsScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
      case 'more':
        return (
          <MoreScreen
            onOpenNotifications={() => setNotifOpen(true)}
            onOpenProfile={() => setProfileOpen(true)}
          />
        );
    }
  };

  return (
    <MobileShell bgClass={isWhiteBg ? 'bg-surface' : 'bg-surface-variant'}>
      <div key={route} className="screen-transition flex-1 flex flex-col">
        {renderScreen()}
      </div>
      <NotificationsSheet open={notifOpen} onClose={() => setNotifOpen(false)} />
      <ProfileSheet open={profileOpen} onClose={() => setProfileOpen(false)} />
    </MobileShell>
  );
};

const RootRouter: React.FC = () => {
  const { isAuthenticated } = useAppState();
  return (
    <RouterProvider initialRoute={isAuthenticated ? 'faculty-home' : 'splash'}>
      <ScreenSwitch />
    </RouterProvider>
  );
};

export const App: React.FC = () => {
  return (
    <AppStateProvider>
      <RootRouter />
    </AppStateProvider>
  );
};

export default App;
