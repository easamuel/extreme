@extends('layouts.app')

@section('title', 'ExtremeSolutions Academy | Applied Software, AI & Product Engineering')
@section('description', 'ExtremeSolutions Academy is live. Join structured, mentor-led cohorts with daily accountability, proctored checkpoints, and verified credentials at academy.extremesolutions.com.ng.')

@section('content')
    <!-- Hero Surface -->
    <section class="brand-surface relative overflow-hidden bg-[#0c1f3a] text-white pt-16 pb-20 md:pt-24 md:pb-32">
        <div class="brand-texture" aria-hidden="true"></div>
        <div class="brand-glow top-0 left-1/3 w-[600px] h-[350px] bg-gradient-to-br from-[#1e3a5f] via-[#00ff88]/10 to-transparent"></div>

        <div class="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 text-center">
            <span class="inline-block text-xs font-bold uppercase tracking-widest text-[#00ff88] mb-4">
                Now Live · academy.extremesolutions.com.ng
            </span>
            <h1 class="mx-auto max-w-4xl text-3xl sm:text-5xl lg:text-[58px] tracking-tight leading-[1.14] reveal">
                <span class="font-light text-white/90">Stop Watching From the Sidelines.</span><br/>
                <span class="font-bold text-white">Start Building What Matters.</span>
            </h1>

            <p class="mx-auto mt-6 max-w-2xl text-sm sm:text-base leading-relaxed text-white/75 reveal">
                A structured, mentor-led academy built for ambitious learners ready to take their craft seriously. Learn directly from engineers and product operators who build and run live production platforms every day.
            </p>

            <div class="mt-10 flex flex-wrap items-center justify-center gap-4 reveal">
                <a href="https://academy.extremesolutions.com.ng" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full bg-[#00ff88] px-8 py-3.5 text-sm font-bold text-[#0a192f] hover:bg-[#00e67a] transition-all shadow-lg hover:-translate-y-0.5">
                    <span>Open Academy Platform</span>
                    <svg class="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                </a>
                <a href="https://academy.extremesolutions.com.ng/register" target="_blank" rel="noopener noreferrer" class="rounded-full border border-white/25 bg-white/10 px-7 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition-all">
                    Enrol in Active Cohort
                </a>
            </div>
        </div>
    </section>

    <!-- Why It's Different -->
    <section class="bg-white py-20 md:py-28">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div class="max-w-3xl mx-auto text-center mb-16 reveal">
                <span class="text-xs font-bold uppercase tracking-wider text-emerald-600">Beyond Passive Tutorials</span>
                <h2 class="mt-2 text-3xl sm:text-4xl font-bold text-[#0c1f3a]">
                    Structured Weekly Topics, Daily Accountability &amp; Real Work
                </h2>
                <div class="w-16 h-1 bg-[#00ff88] mx-auto mt-4"></div>
                <p class="mt-4 text-sm sm:text-base text-gray-600 leading-relaxed">
                    A year from now, you will either hold real skills people gladly pay for—or another folder of unfinished tutorials. ExtremeSolutions Academy replaces aimless self-study with a disciplined, live learning platform.
                </p>
            </div>

            <div class="grid md:grid-cols-3 gap-8 max-w-5xl mx-auto">
                <div class="rounded-2xl bg-[#f8fafc] p-8 border border-gray-200/80 shadow-sm reveal">
                    <div class="w-12 h-12 rounded-xl bg-[#0c1f3a] text-[#00ff88] flex items-center justify-center font-bold text-base mb-6">
                        01
                    </div>
                    <h3 class="text-xl font-bold text-[#0c1f3a] mb-2">Structured Live Cohorts</h3>
                    <p class="text-xs sm:text-sm text-gray-600 leading-relaxed">
                        Progress week by week through focused topics, branded study decks, practical deliverables, and timed checkpoint quizzes inside your dedicated student portal.
                    </p>
                </div>

                <div class="rounded-2xl bg-[#f8fafc] p-8 border border-gray-200/80 shadow-sm reveal">
                    <div class="w-12 h-12 rounded-xl bg-[#0c1f3a] text-[#00ff88] flex items-center justify-center font-bold text-base mb-6">
                        02
                    </div>
                    <h3 class="text-xl font-bold text-[#0c1f3a] mb-2">Practitioner Mentorship</h3>
                    <p class="text-xs sm:text-sm text-gray-600 leading-relaxed">
                        Guided directly by active engineers and product operators with daily tutor check-ins and honest, line-by-line feedback on every submission.
                    </p>
                </div>

                <div class="rounded-2xl bg-[#f8fafc] p-8 border border-gray-200/80 shadow-sm reveal">
                    <div class="w-12 h-12 rounded-xl bg-[#0c1f3a] text-[#00ff88] flex items-center justify-center font-bold text-base mb-6">
                        03
                    </div>
                    <h3 class="text-xl font-bold text-[#0c1f3a] mb-2">Verified Credentials</h3>
                    <p class="text-xs sm:text-sm text-gray-600 leading-relaxed">
                        Complete your cohort milestones and proctored assessments to earn a verified ExtremeSolutions Certificate backed by real work you can prove.
                    </p>
                </div>
            </div>
        </div>
    </section>

    <!-- Direct Launch CTA -->
    <section class="bg-[#f8fafc] py-20 md:py-24 border-t border-gray-200/70">
        <div class="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 text-center reveal">
            <span class="text-xs font-bold uppercase tracking-wider text-emerald-600">Admissions Open</span>
            <h2 class="mt-2 text-3xl sm:text-4xl font-bold text-[#0c1f3a]">
                Ready to Begin Your Cohort?
            </h2>
            <div class="w-16 h-1 bg-[#00ff88] mx-auto mt-4 mb-6"></div>
            <p class="text-sm sm:text-base text-gray-600 leading-relaxed mb-8">
                Explore programmes, tuition options, and enrol directly on the official ExtremeSolutions Academy platform.
            </p>

            <div class="flex flex-wrap items-center justify-center gap-4">
                <a href="https://academy.extremesolutions.com.ng/register" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-2 rounded-full bg-[#0a192f] px-8 py-3.5 text-sm font-bold text-white hover:bg-[#00994d] transition-all shadow-md">
                    <span>Enrol Now</span>
                    <svg class="w-4 h-4 text-[#00ff88]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
                    </svg>
                </a>
                <a href="https://academy.extremesolutions.com.ng/login" target="_blank" rel="noopener noreferrer" class="rounded-full border border-gray-300 bg-white px-7 py-3.5 text-sm font-semibold text-[#0c1f3a] hover:border-[#0c1f3a] transition-all">
                    Student Login
                </a>
            </div>
        </div>
    </section>
@endsection
