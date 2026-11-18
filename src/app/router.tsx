import React from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { ContentListPage } from '../features/content/pages/ContentListPage';
import { ContentDetailPage } from '../features/content/pages/ContentDetailPage';
import { NewContentPage } from '../features/content/pages/NewContentPage';
import { ContentFieldsPage } from '../features/content/pages/ContentFieldsPage';
import { CalendarPage } from '../features/calendar/pages/CalendarPage';
import { SettingsPage } from '../features/settings/pages/SettingsPage';
import { FilesListPage } from '../features/files/pages/FilesListPage';
import { NewFilePage } from '../features/files/pages/NewFilePage';
import { FileDetailPage } from '../features/files/pages/FileDetailPage';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/content" replace />,
      },
      {
        path: 'content',
        element: <ContentListPage />,
      },
      {
        path: 'content/new',
        element: <NewContentPage />,
      },
      {
        path: 'content/fields',
        element: <ContentFieldsPage />,
      },
      {
        path: 'content/:id',
        element: <ContentDetailPage />,
      },
      {
        path: 'calendar',
        element: <CalendarPage />,
      },
      {
        path: 'files',
        element: <FilesListPage />,
      },
      {
        path: 'files/new',
        element: <NewFilePage />,
      },
      {
        path: 'files/:id',
        element: <FileDetailPage />,
      },
      {
        path: 'settings',
        element: <SettingsPage />,
      },
      {
        path: '*',
        element: <Navigate to="/content" replace />,
      },
    ],
  },
]);
