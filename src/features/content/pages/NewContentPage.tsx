import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { createContentItem } from '../../../lib/firestore';
import { scheduleContentReminder } from '../../../lib/notifications';
import { ContentFormData } from '../../../types/content';
import { ContentForm } from '../components/ContentForm';
import { ChevronLeft, AlertCircle } from 'lucide-react';

export const NewContentPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stateData = location.state as { prefillDate?: string; from?: string } | undefined;
  const initialDate = stateData?.prefillDate;
  const returnPath = stateData?.from || '/content';

  const handleSubmit = async (formData: ContentFormData) => {
    if (!user) {
      setErrorMsg('You must be signed in to create content.');
      return;
    }
    setIsSubmitting(true);
    setErrorMsg(null);
    try {
      const created = await createContentItem(user.uid, formData);
      if (created.status === 'scheduled' && created.reminderEnabled) {
        await scheduleContentReminder(created);
      }
      navigate(returnPath, { replace: true });
    } catch (err: any) {
      console.error('Error creating content item:', err);
      setErrorMsg(err.message || 'Failed to create content item. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 p-4 sm:p-6 lg:p-8 max-w-3xl mx-auto w-full">
      <div className="mb-5">
        <button
          type="button"
          onClick={() => navigate(returnPath)}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-[#5A665E] dark:text-[#98A89E] hover:text-[#142018] dark:hover:text-[#ECF2EE] py-1 rounded-lg transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>{returnPath.includes('calendar') ? 'Back to Calendar' : 'Back to Content'}</span>
        </button>
      </div>

      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#142018] dark:text-[#ECF2EE]">
          New content
        </h1>
        <p className="text-xs sm:text-sm text-[#5A665E] dark:text-[#98A89E] mt-1">
          Add video ideas, schedule publication dates, and track your To-Do list.
        </p>
      </div>

      {errorMsg && (
        <div className="p-3.5 mb-5 rounded-xl bg-[#FDECEA] dark:bg-[#451618] border border-[#F5C6C3] dark:border-[#6B2326] text-[#9E1C1C] dark:text-[#FCA5A5] text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <ContentForm
        initialDate={initialDate}
        onSubmit={handleSubmit}
        onCancel={() => navigate(returnPath)}
        isSubmitting={isSubmitting}
        submitLabel="Create Content"
      />
    </div>
  );
};
