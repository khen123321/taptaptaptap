# First admin: explicit operator approval

1. After separately approving and applying 0002, provision the signing key
   using the manual operator script. Apply 0003 only after the key exists.
2. Create the intended user in Neon Auth through the approved account
   onboarding process. Verify the account and independently confirm its UUID.
   Do not use an email match as proof of authorization.
3. A trusted owner reviews the UUID and intended administrator identity.
   In a transaction, explicitly insert a profile with a new profile ID,
   user_id and neon_subject set to the verified UUID, the approved email,
   and role 'admin'. Check the affected row and commit only after review.
   Never run this as an automatic signup trigger or application action.
4. Sign in through the staged preview. Verify that an unlinked account is
   denied. Further accounts default to customer; promotion requires a separate
   reviewed owner action. Record the operator and approval outside the app.

No account, profile or privilege is created by these instructions.
