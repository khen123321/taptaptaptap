begin;
alter table public.featured_businesses add column logo_crop jsonb
  default '{"zoom":1,"x":0,"y":0}'::jsonb;
alter table public.featured_businesses add constraint featured_logo_crop_valid check (
  case when logo_crop is null then true
       when jsonb_typeof(logo_crop) = 'object'
         and logo_crop ?& array['zoom', 'x', 'y']
         and jsonb_typeof(logo_crop->'zoom') = 'number'
         and jsonb_typeof(logo_crop->'x') = 'number'
         and jsonb_typeof(logo_crop->'y') = 'number'
       then (logo_crop->>'zoom')::numeric between 1 and 4
         and (logo_crop->>'x')::numeric between -2 and 2
         and (logo_crop->>'y')::numeric between -2 and 2
       else false end
);
commit;
