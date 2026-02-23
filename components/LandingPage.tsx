
import React from 'react';

interface LandingPageProps {
   onUploadPDF: () => void;
   onImportURL: () => void;
   onImportYoutube: () => void;
   onImportRepo: () => void;
   onImportCode: () => void;
   onCreateNote: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
   onUploadPDF,
   onImportURL,
   onImportYoutube,
   onImportRepo,
   onCreateNote
}) => {
   return (
      <div className="h-full bg-brand-bg dark:bg-zinc-950 transition-colors duration-300 overflow-y-auto flex items-center justify-center">
         <div className="max-w-2xl w-full p-6 sm:p-8">

            {/* Header */}
            <div className="mb-10 sm:mb-12 text-center">
               <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-brand-primary/5 dark:bg-indigo-500/10 text-brand-primary dark:text-indigo-400 text-xs font-medium mb-4">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  AI-Powered Research
               </div>
               <h1 className="text-2xl sm:text-3xl font-bold text-brand-teal dark:text-white mb-3 tracking-tight">
                  Research Workspace
               </h1>
               <p className="text-brand-grey dark:text-zinc-400 text-base sm:text-lg max-w-lg mx-auto leading-relaxed">
                  Capture documents, synthesize findings, and organize your knowledge base.
               </p>
            </div>

            {/* Quick Actions Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 mb-10 sm:mb-12">
               <button
                  onClick={onCreateNote}
                  className="group flex flex-col items-center text-center p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-brand-lightGrey/60 dark:border-zinc-800 rounded-2xl hover:border-emerald-400/60 dark:hover:border-emerald-500/40 hover:shadow-lg hover:shadow-emerald-500/5 transition-all duration-200"
               >
                  <div className="mb-3 w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform duration-200">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  </div>
                  <h3 className="font-semibold text-sm text-brand-teal dark:text-zinc-200">Create Note</h3>
                  <p className="text-xs text-brand-grey dark:text-zinc-500 mt-1">Start writing</p>
               </button>

               <button
                  onClick={onUploadPDF}
                  className="group flex flex-col items-center text-center p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-brand-lightGrey/60 dark:border-zinc-800 rounded-2xl hover:border-red-400/60 dark:hover:border-red-500/40 hover:shadow-lg hover:shadow-red-500/5 transition-all duration-200"
               >
                  <div className="mb-3 w-12 h-12 rounded-xl bg-red-50 dark:bg-red-950/30 flex items-center justify-center text-red-500 group-hover:scale-110 transition-transform duration-200">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  </div>
                  <h3 className="font-semibold text-sm text-brand-teal dark:text-zinc-200">Import PDF</h3>
                  <p className="text-xs text-brand-grey dark:text-zinc-500 mt-1">Multiple files supported</p>
               </button>

               <button
                  onClick={onImportURL}
                  className="group flex flex-col items-center text-center p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-brand-lightGrey/60 dark:border-zinc-800 rounded-2xl hover:border-blue-400/60 dark:hover:border-blue-500/40 hover:shadow-lg hover:shadow-blue-500/5 transition-all duration-200"
               >
                  <div className="mb-3 w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/30 flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform duration-200">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                  </div>
                  <h3 className="font-semibold text-sm text-brand-teal dark:text-zinc-200">Import URL</h3>
                  <p className="text-xs text-brand-grey dark:text-zinc-500 mt-1">Articles & blogs</p>
               </button>

               <button
                  onClick={onImportYoutube}
                  className="group flex flex-col items-center text-center p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-brand-lightGrey/60 dark:border-zinc-800 rounded-2xl hover:border-rose-400/60 dark:hover:border-rose-500/40 hover:shadow-lg hover:shadow-rose-500/5 transition-all duration-200"
               >
                  <div className="mb-3 w-12 h-12 rounded-xl bg-rose-50 dark:bg-rose-950/30 flex items-center justify-center text-rose-500 group-hover:scale-110 transition-transform duration-200">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <h3 className="font-semibold text-sm text-brand-teal dark:text-zinc-200">Import YouTube</h3>
                  <p className="text-xs text-brand-grey dark:text-zinc-500 mt-1">Get transcripts</p>
               </button>

               <button
                  onClick={onImportRepo}
                  className="group flex flex-col items-center text-center p-5 sm:p-6 bg-white dark:bg-zinc-900 border border-brand-lightGrey/60 dark:border-zinc-800 rounded-2xl hover:border-cyan-400/60 dark:hover:border-cyan-500/40 hover:shadow-lg hover:shadow-cyan-500/5 transition-all duration-200"
               >
                  <div className="mb-3 w-12 h-12 rounded-xl bg-cyan-50 dark:bg-cyan-950/30 flex items-center justify-center text-cyan-500 group-hover:scale-110 transition-transform duration-200">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                  </div>
                  <h3 className="font-semibold text-sm text-brand-teal dark:text-zinc-200">Import Repo</h3>
                  <p className="text-xs text-brand-grey dark:text-zinc-500 mt-1">Folder or Git URL</p>
               </button>
            </div>

            {/* Footer Info */}
            <div className="pt-8 border-t border-brand-lightGrey/40 dark:border-zinc-800/60 flex flex-col items-center">
               <h4 className="text-[10px] font-bold text-brand-grey/60 dark:text-zinc-600 uppercase tracking-[0.2em] mb-5">How it works</h4>
               <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10 text-sm text-brand-grey dark:text-zinc-400">
                  <div className="flex items-center gap-3">
                     <span className="w-7 h-7 rounded-full bg-brand-primary/10 dark:bg-indigo-500/10 flex items-center justify-center text-xs font-bold text-brand-primary dark:text-indigo-400">1</span>
                     <span className="text-sm">Capture Content</span>
                  </div>
                  <div className="hidden sm:block w-8 h-px bg-brand-lightGrey dark:bg-zinc-800"></div>
                  <div className="flex items-center gap-3">
                     <span className="w-7 h-7 rounded-full bg-brand-primary/10 dark:bg-indigo-500/10 flex items-center justify-center text-xs font-bold text-brand-primary dark:text-indigo-400">2</span>
                     <span className="text-sm">AI Synthesis</span>
                  </div>
                  <div className="hidden sm:block w-8 h-px bg-brand-lightGrey dark:bg-zinc-800"></div>
                  <div className="flex items-center gap-3">
                     <span className="w-7 h-7 rounded-full bg-brand-primary/10 dark:bg-indigo-500/10 flex items-center justify-center text-xs font-bold text-brand-primary dark:text-indigo-400">3</span>
                     <span className="text-sm">Brainstorm</span>
                  </div>
               </div>
            </div>
         </div>
      </div>
   );
};