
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
      <div className="h-full bg-transparent overflow-y-auto flex items-center justify-center relative">
         <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-brand-primary/10 rounded-full blur-[120px] pointer-events-none"></div>
         <div className="max-w-3xl w-full p-6 sm:p-8 relative z-10">

            {/* Header */}
            <div className="mb-12 sm:mb-16 text-center">
               <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-brand-primary/10 border border-brand-primary/20 text-brand-primary text-xs font-bold tracking-wider mb-6 shadow-[0_0_15px_rgba(129,140,248,0.15)]">
                  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" /></svg>
                  AI-POWERED RESEARCH
               </div>
               <h1 className="text-2xl sm:text-3xl font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-brand-teal to-brand-grey dark:from-white dark:to-zinc-400 mb-4 tracking-tight drop-shadow-sm">
                  Research Workspace
               </h1>
               <p className="text-brand-grey text-base sm:text-lg max-w-xl mx-auto leading-relaxed font-medium">
                  Capture documents, synthesize findings, and organize your knowledge base.
               </p>
            </div>

            {/* Quick Actions Grid */}
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mb-12 sm:mb-16">
               <button
                  onClick={onCreateNote}
                  className="group relative flex flex-col items-center text-center p-6 bg-brand-surface/80 backdrop-blur-md border border-brand-lightGrey rounded-2xl hover:border-emerald-500/50 hover:shadow-[0_8px_30px_rgba(16,185,129,0.15)] transition-all duration-300 overflow-hidden"
               >
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-teal/[0.02] dark:from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="mb-4 w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 group-hover:scale-110 group-hover:bg-emerald-500/20 transition-all duration-300">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 drop-shadow-[0_0_8px_rgba(16,185,129,0.5)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" /></svg>
                  </div>
                  <h3 className="font-bold text-sm text-brand-teal tracking-wide">Create Note</h3>
                  <p className="text-xs text-brand-grey mt-2">Start writing from scratch</p>
               </button>

               <button
                  onClick={onUploadPDF}
                  className="group relative flex flex-col items-center text-center p-6 bg-brand-surface/80 backdrop-blur-md border border-brand-lightGrey rounded-2xl hover:border-rose-500/50 hover:shadow-[0_8px_30px_rgba(244,63,94,0.15)] transition-all duration-300 overflow-hidden"
               >
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-teal/[0.02] dark:from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="mb-4 w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center text-rose-400 group-hover:scale-110 group-hover:bg-rose-500/20 transition-all duration-300">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 drop-shadow-[0_0_8px_rgba(244,63,94,0.5)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>
                  </div>
                  <h3 className="font-bold text-sm text-brand-teal tracking-wide">Import PDF</h3>
                  <p className="text-xs text-brand-grey mt-2">Books, papers & slides</p>
               </button>

               <button
                  onClick={onImportURL}
                  className="group relative flex flex-col items-center text-center p-6 bg-brand-surface/80 backdrop-blur-md border border-brand-lightGrey rounded-2xl hover:border-blue-500/50 hover:shadow-[0_8px_30px_rgba(59,130,246,0.15)] transition-all duration-300 overflow-hidden"
               >
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-teal/[0.02] dark:from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="mb-4 w-14 h-14 rounded-2xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 group-hover:scale-110 group-hover:bg-blue-500/20 transition-all duration-300">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 drop-shadow-[0_0_8px_rgba(59,130,246,0.5)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9" /></svg>
                  </div>
                  <h3 className="font-bold text-sm text-brand-teal tracking-wide">Import URL</h3>
                  <p className="text-xs text-brand-grey mt-2">Articles & web pages</p>
               </button>

               <button
                  onClick={onImportYoutube}
                  className="group relative flex flex-col items-center text-center p-6 bg-brand-surface/80 backdrop-blur-md border border-brand-lightGrey rounded-2xl hover:border-fuchsia-500/50 hover:shadow-[0_8px_30px_rgba(217,70,239,0.15)] transition-all duration-300 overflow-hidden"
               >
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-teal/[0.02] dark:from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="mb-4 w-14 h-14 rounded-2xl bg-fuchsia-500/10 border border-fuchsia-500/20 flex items-center justify-center text-fuchsia-400 group-hover:scale-110 group-hover:bg-fuchsia-500/20 transition-all duration-300">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 drop-shadow-[0_0_8px_rgba(217,70,239,0.5)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                  </div>
                  <h3 className="font-bold text-sm text-brand-teal tracking-wide">Import YouTube</h3>
                  <p className="text-xs text-brand-grey mt-2">Video transcripts & notes</p>
               </button>

               <button
                  onClick={onImportRepo}
                  className="group relative flex flex-col items-center text-center p-6 bg-brand-surface/80 backdrop-blur-md border border-brand-lightGrey rounded-2xl hover:border-cyan-500/50 hover:shadow-[0_8px_30px_rgba(6,182,212,0.15)] transition-all duration-300 overflow-hidden"
               >
                  <div className="absolute inset-0 bg-gradient-to-b from-brand-teal/[0.02] dark:from-white/[0.02] to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
                  <div className="mb-4 w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400 group-hover:scale-110 group-hover:bg-cyan-500/20 transition-all duration-300">
                     <svg xmlns="http://www.w3.org/2000/svg" className="h-7 w-7 drop-shadow-[0_0_8px_rgba(6,182,212,0.5)]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z" /></svg>
                  </div>
                  <h3 className="font-bold text-sm text-brand-teal tracking-wide">Import Repo</h3>
                  <p className="text-xs text-brand-grey mt-2">Code logic & structure</p>
               </button>
            </div>

            {/* Footer Info */}
            <div className="pt-8 flex flex-col items-center relative z-10">
               <div className="absolute top-0 inset-x-12 h-[1px] bg-gradient-to-r from-transparent via-white/10 to-transparent"></div>
               <h4 className="text-xs font-bold text-brand-grey dark:text-brand-grey uppercase tracking-[0.3em] mb-6">How it works</h4>
               <div className="flex flex-col sm:flex-row items-center gap-6 sm:gap-10 text-sm font-medium text-brand-grey">
                  <div className="flex items-center gap-3">
                     <span className="w-8 h-8 rounded-full bg-brand-primary/20 border border-brand-primary/30 flex items-center justify-center text-xs font-bold text-brand-primary shadow-[0_0_10px_rgba(129,140,248,0.2)]">1</span>
                     <span>Capture Content</span>
                  </div>
                  <div className="hidden sm:block w-10 h-[1px] bg-brand-lightGrey"></div>
                  <div className="flex items-center gap-3">
                     <span className="w-8 h-8 rounded-full bg-brand-primary/20 border border-brand-primary/30 flex items-center justify-center text-xs font-bold text-brand-primary shadow-[0_0_10px_rgba(129,140,248,0.2)]">2</span>
                     <span>AI Synthesis</span>
                  </div>
                  <div className="hidden sm:block w-10 h-[1px] bg-brand-lightGrey"></div>
                  <div className="flex items-center gap-3">
                     <span className="w-8 h-8 rounded-full bg-brand-primary/20 border border-brand-primary/30 flex items-center justify-center text-xs font-bold text-brand-primary shadow-[0_0_10px_rgba(129,140,248,0.2)]">3</span>
                     <span>Brainstorm</span>
                  </div>
               </div>
            </div>
         </div>
      </div>
   );
};