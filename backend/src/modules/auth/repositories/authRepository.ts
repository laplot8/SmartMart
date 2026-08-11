import { User, IUser } from '../../../models/User';

interface FindOptions {
  selectPassword?: boolean;
  selectOtp?: boolean;
  selectResetOtp?: boolean;
  selectResetToken?: boolean;
}

const buildSelect = (options?: FindOptions): string => {
  const fields: string[] = [];
  if (options?.selectPassword) fields.push('+password');
  if (options?.selectOtp) fields.push('+otp +otpExpiresAt');
  if (options?.selectResetOtp) fields.push('+resetOtp +resetOtpExpiresAt');
  if (options?.selectResetToken) fields.push('+resetPasswordToken +resetPasswordExpiresAt');
  return fields.join(' ');
};

export const findUserByEmail = async (
  email: string,
  options?: FindOptions,
): Promise<IUser | null> => {
  const select = buildSelect(options);
  const query = User.findOne({ email: email.toLowerCase() });
  if (select) query.select(select);
  return query.exec();
};

export const createUser = async (data: Partial<IUser>): Promise<IUser> => {
  return User.create(data);
};

export const findUserById = async (id: string): Promise<IUser | null> => {
  return User.findById(id).exec();
};

export const updateUser = async (id: string, data: Partial<IUser>): Promise<IUser | null> => {
  return User.findByIdAndUpdate(id, data, { new: true }).exec();
};

export const saveUser = async (user: IUser): Promise<IUser> => {
  return user.save();
};

export const findUserByEmailWithPassword = async (email: string): Promise<IUser | null> => {
  return User.findOne({ email: email.toLowerCase() }).select('+password').exec();
};

export const findUserByIdWithPassword = async (id: string): Promise<IUser | null> => {
  return User.findById(id).select('+password').exec();
};

export const findUserByResetToken = async (token: string): Promise<IUser | null> => {
  return User.findOne({
    resetPasswordToken: token,
    resetPasswordExpiresAt: { $gt: new Date() },
  })
    .select('+resetPasswordToken +resetPasswordExpiresAt +password')
    .exec();
};
