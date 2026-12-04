-- ============================================================================
-- TỦ THUỐC GIA ĐÌNH - HYBRID RAG (PGVECTOR 768D + TSVECTOR + RRF)
-- Hướng dẫn: Dán toàn bộ nội dung file này vào Supabase SQL Editor và nhấn Run.
-- ============================================================================

-- 0. Đảm bảo quyền đọc tài liệu Dược thư dùng chung (user_id IS NULL) cho hàm RPC
-- (Policy SELECT trong schema.sql đã cho phép user_id IS NULL OR auth.uid() = user_id)
grant usage on schema public to anon, authenticated;
grant select on public.drug_documents to anon, authenticated;

-- 1. Bổ sung cột tsvector phục vụ tìm kiếm từ khóa tiếng Việt ('simple') và chỉ mục GIN
alter table public.drug_documents
  add column if not exists fts tsvector
  generated always as (
    to_tsvector(
      'simple',
      coalesce(title, '') || ' ' || coalesce(content, '') || ' ' || coalesce(source, '')
    )
  ) stored;

create index if not exists idx_drug_documents_fts_gin
  on public.drug_documents using gin (fts);

create index if not exists idx_drug_documents_metadata_gin
  on public.drug_documents using gin (metadata);

-- 2. Hàm RPC tìm kiếm lai Hybrid Search (Vector Cosine + Full-Text Search + RRF)
create or replace function public.match_drug_hybrid(
  query_text text,
  query_embedding vector(768),
  match_count int default 6,
  rrf_k int default 60,
  search_mode text default 'hybrid'
)
returns table (
  id uuid,
  medicine_id uuid,
  title text,
  content text,
  source text,
  metadata jsonb,
  vector_score float,
  keyword_score float,
  rrf_score float
)
language sql
stable
set search_path = public, extensions
as $$
  with accessible_docs as (
    select
      d.id,
      d.medicine_id,
      d.title,
      d.content,
      d.source,
      d.metadata,
      d.embedding,
      d.fts
    from public.drug_documents d
    where (d.user_id is null or d.user_id = (select auth.uid()))
      and coalesce((d.metadata->>'chunk_index')::int, 1) > 0
  ),
  vec_ranked as (
    select
      a.id,
      (1.0 - (a.embedding <=> query_embedding))::float as v_score,
      row_number() over (order by a.embedding <=> query_embedding asc) as v_rank
    from accessible_docs a
    where a.embedding is not null
    order by a.embedding <=> query_embedding asc
    limit 40
  ),
  kw_tokens as (
    select array_agg(quote_literal(tok)) as toks
    from unnest(tsvector_to_array(to_tsvector('simple', coalesce(query_text, '')))) as tok
    where length(tok) >= 2
      and tok <> all(array[
        'là','có','không','cho','của','và','hay','được','bao','nhiêu',
        'mấy','như','thế','nào','khi','bị','với','trên','trong','này',
        'gì','sao','nên','cần','uống','thuốc','ông','bà','anh','chị',
        'hôm','nay','một'
      ])
  ),
  kw_query as (
    select
      case
        when toks is not null and array_length(toks, 1) > 0
          then to_tsquery('simple', array_to_string(toks, ' | '))
        else null::tsquery
      end as q
    from kw_tokens
  ),
  kw_ranked as (
    select
      a.id,
      (ts_rank(a.fts, kq.q, 1) + ts_rank_cd(a.fts, kq.q))::float as k_score,
      row_number() over (order by (ts_rank(a.fts, kq.q, 1) + ts_rank_cd(a.fts, kq.q)) desc) as k_rank
    from accessible_docs a
    cross join kw_query kq
    where kq.q is not null and a.fts @@ kq.q
    order by k_score desc
    limit 40
  ),
  combined as (
    select
      coalesce(v.id, k.id) as doc_id,
      coalesce(v.v_score, 0.0)::float as vector_score,
      coalesce(k.k_score, 0.0)::float as keyword_score,
      case
        when search_mode = 'vector' then coalesce(v.v_score, 0.0)
        when search_mode = 'keyword' then coalesce(k.k_score, 0.0)
        else
          coalesce(1.0 / (rrf_k + v.v_rank), 0.0) +
          coalesce(1.0 / (rrf_k + k.k_rank), 0.0)
      end::float as rrf_score
    from vec_ranked v
    full outer join kw_ranked k on v.id = k.id
  )
  select
    a.id,
    a.medicine_id,
    a.title,
    a.content,
    a.source,
    a.metadata,
    c.vector_score,
    c.keyword_score,
    c.rrf_score
  from combined c
  join accessible_docs a on a.id = c.doc_id
  order by c.rrf_score desc
  limit match_count;
$$;

grant execute on function public.match_drug_hybrid(text, vector(768), int, int, text) to authenticated, anon;
