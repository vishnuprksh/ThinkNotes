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
   onImportCode,
   onCreateNote
}) => {
   return (
      <div className="h-full bg-brand-bg dark:bg-zinc-950 transition-colors duration-300 overflow-y-auto flex items-center justify-center">
         <div className="max-w-2xl w-full p-8">

            {/* Header */}
            <div className="mb-12 text-center">
               <h1 className="text-3xl font-semibold text-brand-teal dark:text-white mb-3 tracking-tight">
                  Research Workspace
               </h1>
               <p className="text-brand-grey dark:text-zinc-400 font-light text-lg">
                  Capture documents, synthesize findings, and organize your knowledge base.
               </p>
            </div>

            {/* Quick Actions Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mb-12">
               <button
                  onClick={onCreateNote}
                  className="group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm"
               >
                  <div className="mb-4 text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  </div>
                  <h3 className="font-medium text-brand-teal dark:text-zinc-200">Add Note</h3>
                  <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Start writing from scratch.</p>
               </button>

               <button
                  onClick={onUploadPDF}
                  className="group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm"
               >
                  <div className="mb-4 text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  </div>
                  <h3 className="font-medium text-brand-teal dark:text-zinc-200">Import PDF</h3>
                  <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze research papers.</p>
               </button>

               <button
                  onClick={onImportURL}
                  className="group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm"
               >
                  <div className="mb-4 text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                  </div>
                  <h3 className="font-medium text-brand-teal dark:text-zinc-200">Import Article</h3>
                  <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Summarize web articles.</p>
               </button>

               <button
                  onClick={onImportYoutube}
                  className="group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm"
               >
                  <div className="mb-4 text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path fillRule="evenodd" d="M21 12c0 1.268-.63 2.39-1.593 3.068a3.745 3.745 0 01-1.043 3.296 3.745 3.745 0 01-3.296 1.043A3.745 3.745 0 0112 21c-1.268 0-2.39-.63-3.068-1.593a3.746 3.746 0 01-3.296-1.043 3.745 3.745 0 01-1.043-3.296A3.745 3.745 0 013 12c0-1.268.63-2.39 1.593-3.068a3.745 3.745 0 011.043-3.296 3.746 3.746 0 013.296-1.043A3.746 3.746 0 0112 3c1.268 0 2.39.63 3.068 1.593a3.746 3.746 0 013.296 1.043 3.746 3.746 0 011.043 3.296A3.745 3.745 0 0121 12z" clipRule="evenodd" /></svg>
                  </div>
                  <h3 className="font-medium text-brand-teal dark:text-zinc-200">Import Video</h3>
                  <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze YouTube videos.</p>
               </button>

               <button
                  onClick={onImportRepo}
                  className="group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm"
               >
                  <div className="mb-4 text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                  </div>
                  <h3 className="font-medium text-brand-teal dark:text-zinc-200">Import Repo <span className="text-xs font-normal opacity-70">(experimental)</span></h3>
                  <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze local repositories.</p>
               </button>

               <button
                  onClick={onImportCode}
                  className="group flex flex-col items-center text-center p-6 bg-brand-surface dark:bg-zinc-900 border border-brand-lightGrey dark:border-zinc-800 rounded-lg hover:border-brand-sky dark:hover:border-indigo-500 transition-colors shadow-sm"
               >
                  <div className="mb-4 text-brand-teal dark:text-zinc-300 group-hover:text-brand-sky dark:group-hover:text-indigo-400 transition-colors">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4" /></svg>
                  </div>
                  <h3 className="font-medium text-brand-teal dark:text-zinc-200">Import Code</h3>
                  <p className="text-sm text-brand-grey dark:text-zinc-500 mt-1">Analyze code snippets.</p>
               </button>
            </div>

            {/* Footer Info */}
            <div className="pt-8 border-t border-brand-lightGrey dark:border-zinc-800 flex flex-col items-center">
               <h4 className="text-xs font-semibold text-brand-grey dark:text-zinc-500 uppercase tracking-widest mb-4">Workflow Steps</h4>
               <div className="flex flex-col sm:flex-row gap-8 text-sm text-brand-grey dark:text-zinc-400">
                  <div className="flex flex-col items-center gap-2">
                     <span className="w-6 h-6 rounded-full bg-brand-lightGrey dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold">1</span>
                     <span>Capture Content</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                     <span className="w-6 h-6 rounded-full bg-brand-lightGrey dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold">2</span>
                     <span>AI Synthesis</span>
                  </div>
                  <div className="flex flex-col items-center gap-2">
                     <span className="w-6 h-6 rounded-full bg-brand-lightGrey dark:bg-zinc-800 flex items-center justify-center text-[10px] font-bold">3</span>
                     <span>Brainstorm</span>
                  </div>
               </div>
            </div>
         </div>
      </div>
   );
};