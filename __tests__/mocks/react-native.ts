export const Platform = {
  OS: 'web',
  select: <T,>(obj: { web?: T; default?: T }) => obj.web ?? obj.default,
};
export default { Platform };
