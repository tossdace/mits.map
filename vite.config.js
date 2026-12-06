import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: '/',
  plugins: [tailwindcss()],
  build: {
    rolldownOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        signIn: resolve(import.meta.dirname, 'signin.html'),
        studentSignIn: resolve(import.meta.dirname, 'student-signin.html'),
        studentRegister: resolve(import.meta.dirname, 'student-register.html'),
        studentAcademicDetails: resolve(import.meta.dirname, 'student-academic-details.html'),
        teacherSignIn: resolve(import.meta.dirname, 'teacher-signin.html'),
        teacherRegister: resolve(import.meta.dirname, 'teacher-register.html'),
        guestRegister: resolve(import.meta.dirname, 'guest-register.html'),
        classrooms: resolve(import.meta.dirname, 'classrooms.html'),
        labs: resolve(import.meta.dirname, 'labs.html'),
        essentials: resolve(import.meta.dirname, 'essentials.html'),
        staffRooms: resolve(import.meta.dirname, 'staff-rooms.html'),
        academicTeam: resolve(import.meta.dirname, 'academic-team.html'),
        threeDMap: resolve(import.meta.dirname, '3d-map.html'),
      },
    },
  },
});
