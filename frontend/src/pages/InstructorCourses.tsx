import React from 'react';
import { InstructorDashboard } from './InstructorDashboard';

// Export InstructorDashboard as InstructorCourses for seamless backward routing compatibility
export const InstructorCourses: React.FC = () => {
  return <InstructorDashboard />;
};

export default InstructorCourses;
