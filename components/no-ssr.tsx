"use client";

import dynamic from 'next/dynamic';
import React, { ReactElement } from 'react';

// SSRを無効化してクライアントサイドでのみレンダリング
function NoSSRComponent({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

// dynamic importでSSRを無効化
export const NoSSR = dynamic(() => Promise.resolve(NoSSRComponent), {
  ssr: false,
  loading: () => <div className="min-h-screen bg-background" />
});

export default NoSSR;
