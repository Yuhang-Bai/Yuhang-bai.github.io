// Start the reader independently of the larger formula renderer.
window.MathJax = {
  startup: {
    typeset: false,
    ready() {
      MathJax.startup.defaultReady();
      MathJax.startup.promise.then(() => {
        if (typeof typeset === 'function') typeset(document);
      });
    }
  },
  tex: {
    packages: ['base', 'ams', 'newcommand', 'noundefined', 'boldsymbol'],
    maxMacros: 500,
    maxBuffer: 15000
  },
  svg: {fontCache:'local',internalSpeechTitles:false},
  options: {enableMenu:false,enableAssistiveMml:false}
};
