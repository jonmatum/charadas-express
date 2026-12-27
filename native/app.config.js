module.exports = ({config}) => {
 const base=process.env.PWA_BASE_PATH;
 return base?{...config,experiments:{...config.experiments,baseUrl:base}}:config;
};
