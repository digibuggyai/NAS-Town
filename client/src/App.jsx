import { Suspense, lazy, useEffect } from 'react';
import { Navigate, Route, Routes, useParams } from 'react-router';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
const Products = lazy(() => import('./pages/Products.jsx'));
const ProductDetail = lazy(() => import('./pages/ProductDetail.jsx'));
const SolutionsIndex = lazy(() => import('./pages/SolutionsIndex.jsx'));
const ServicesIndex = lazy(() => import('./pages/ServicesIndex.jsx'));
const Brand = lazy(() => import('./pages/Brand.jsx'));
const Rent = lazy(() => import('./pages/Rent.jsx'));
const Service = lazy(() => import('./pages/Service.jsx'));
const Configurator = lazy(() => import('./pages/Configurator.jsx'));
const FinderPage = lazy(() => import('./pages/FinderPage.jsx'));
const Resource = lazy(() => import('./pages/Resource.jsx'));
const BlogPost = lazy(() => import('./pages/BlogPost.jsx'));
const About = lazy(() => import('./pages/About.jsx'));
const SitemapPage = lazy(() => import('./pages/SitemapPage.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const ResourcesIndex = lazy(() => import('./pages/ResourcesIndex.jsx'));
const CapacityIndex = lazy(() => import('./pages/CapacityIndex.jsx'));
const CapacityPage = lazy(() => import('./pages/CapacityPage.jsx'));
const PrivacyPolicy = lazy(() => import('./pages/Legal.jsx').then((m) => ({ default: m.PrivacyPolicy })));
const Terms = lazy(() => import('./pages/Legal.jsx').then((m) => ({ default: m.Terms })));

const AdminApp = lazy(() => import('./pages/admin/AdminApp.jsx'));

function SolutionRedirect() {
  const { slug } = useParams();
  return <Navigate to={{ pathname: '/solutions', hash: `#${slug}` }} replace />;
}

export default function App() {
  useEffect(() => document.getElementById('root')?.removeAttribute('data-prerendered'), []);
  return (
    <Routes>
      <Route path="admin/*" element={<Suspense fallback={null}><AdminApp /></Suspense>} />
      <Route element={<Layout />}>
        <Route index element={<Home />} />    
        <Route path="products" element={<Products />} />
        <Route path="products/:slug" element={<ProductDetail />} />
        <Route path="nas" element={<CapacityIndex />} />
        <Route path="nas/:size" element={<CapacityPage />} />
        <Route path="solutions" element={<SolutionsIndex />} />
        <Route path="solutions/:slug" element={<SolutionRedirect />} />
        <Route path="brands/other" element={<Navigate to="/brands/asustor" replace />} />
        <Route path="brands/:slug" element={<Brand />} />
        <Route path="rent" element={<Rent />} />
        <Route path="services" element={<ServicesIndex />} />
        <Route path="services/:slug" element={<Service />} />
        <Route path="tools/calculator" element={<Navigate to={{ pathname: '/finder', hash: '#roi' }} replace />} />
        <Route path="tools/configurator" element={<Configurator />} />
        <Route path="finder" element={<FinderPage />} />
        <Route path="resources" element={<ResourcesIndex />} />
        <Route path="resources/:slug" element={<Resource />} />
        <Route path="blog/:slug" element={<BlogPost />} />
        <Route path="about" element={<About />} />
        <Route path="contact" element={<Navigate to="/about#contact" replace />} />
        <Route path="sitemap" element={<SitemapPage />} />
        <Route path="privacy" element={<PrivacyPolicy />} />
        <Route path="terms" element={<Terms />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}