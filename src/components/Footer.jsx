import React from 'react';

const legalLinks = [
  'Internet Service Terms',

  'Cookie Warning',
  'Support',
  'Feedback',
];

const languageLinks = [
  'United States',
  'Español (México)',
  'العربية',
  'Русский',
  '简体中文',
  'Français (France)',
  '한국어',
  'Português (Brasil)',
  'Tiếng Việt',
  '繁體中文 (台灣)',
];

export default function Footer() {
  return (
    <footer className="w-full min-h-44 bg-[#181818] text-neutral-400 text-xs px-6 py-12 md:px-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 mt-auto">
      {/* Left Side: Copyright & Legal */}
      <div className="flex flex-col gap-2.5">
        <p className="tracking-wide text-neutral-300">
          Copyright © 2026 SoundWave Inc. All rights reserved.
        </p>

        <div className="flex flex-wrap gap-x-4 gap-y-2">
          {legalLinks.map((link) => (
            <a
              key={link}
              href="#"
              className="hover:text-white hover:underline transition-colors duration-150"
            >
              {link}
            </a>
          ))}
        </div>
      </div>

      {/* Right Side: Language & Region */}
      <div className="flex flex-wrap gap-x-4 gap-y-2 md:justify-end max-w-full md:max-w-[60%]">
        {languageLinks.map((language) => (
          <a
            key={language}
            href="#"
            className="hover:text-white hover:underline transition-colors duration-150 whitespace-nowrap"
          >
            {language}
          </a>
        ))}
      </div>
    </footer>
  );
}
